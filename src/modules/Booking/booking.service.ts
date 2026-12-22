import { prisma } from '../../lib/prisma';
import { initiatePayment } from '../Payment/payment.service';
import AppError from '../../errors/AppError';

const createBooking = async (studentId: string, payload: any) => {
  // Payload should have tutorId, date, startTime, endTime
  const bookingDate = new Date(payload.date);
  if (Number.isNaN(bookingDate.getTime())) {
    throw new AppError(400, 'Invalid booking date');
  }
  if (payload.startTime >= payload.endTime) {
    throw new AppError(400, 'End time must be after start time');
  }

  // Prevent double booking for the same tutor on overlapping time slots
  const dayStart = new Date(bookingDate);
  dayStart.setUTCHours(0, 0, 0, 0);
  const dayEnd = new Date(dayStart);
  dayEnd.setUTCDate(dayEnd.getUTCDate() + 1);

  const conflictingBooking = await prisma.bookings.findFirst({
    where: {
      tutorId: payload.tutorId,
      date: { gte: dayStart, lt: dayEnd },
      status: { in: ['PENDING', 'CONFIRMED'] },
      AND: [
        { startTime: { lt: payload.endTime } },
        { endTime: { gt: payload.startTime } },
      ],
    },
  });

  if (conflictingBooking) {
    throw new AppError(
      409,
      'This tutor is already booked for the selected date and time slot.'
    );
  }

  // Booking starts as PENDING — payment must be completed to become CONFIRMED
  const booking = await prisma.bookings.create({
    data: {
      ...payload,
      date: bookingDate,
      studentId,
      status: 'PENDING',
    },
  });

  // Auto-initiate SSLCommerz payment and return the gateway URL
  const { paymentUrl, transactionId } = await initiatePayment(booking.id);

  return { booking, paymentUrl, transactionId };
};

const getMyBookings = async (userId: string, role: string) => {
  // If role is TUTOR, find by their tutorProfile id
  if (role === 'TUTOR') {
    const tutorProfile = await prisma.tutorProfiles.findUnique({
      where: { authorId: userId }
    });
    if (!tutorProfile) return [];
    
    return await prisma.bookings.findMany({
      where: { tutorId: tutorProfile.id },
      include: { student: { select: { name: true, email: true } } },
      orderBy: { createdAt: 'desc' }
    });
  }

  // If role is STUDENT, find by their own user id
  return await prisma.bookings.findMany({
    where: { studentId: userId },
    include: { 
      tutor: { 
        include: { user: { select: { name: true, email: true } } } 
      },
      review: true,
      payment: true,
    },
    orderBy: { createdAt: 'desc' }
  });
};

const getBookingDetails = async (id: string) => {
  return await prisma.bookings.findUnique({
    where: { id },
    include: {
      student: { select: { name: true, email: true } },
      tutor: { include: { user: { select: { name: true } } } },
      review: true,
      payment: true,
    }
  });
};

const updateBookingStatus = async (id: string, userId: string, role: string, status: 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED') => {
  const booking = await prisma.bookings.findUnique({ 
    where: { id }, 
    include: { tutor: true } 
  });
  
  if (!booking) {
    throw new Error('Booking not found');
  }

  // Business logic based on flow diagram:
  // Student can cancel
  if (role === 'STUDENT' && status === 'CANCELLED') {
    if (booking.studentId !== userId) throw new Error('Not authorized to cancel this booking');
  } 
  // Tutor can mark complete
  else if (role === 'TUTOR' && status === 'COMPLETED') {
    if (booking.tutor.authorId !== userId) throw new Error('Not authorized to complete this booking');
  } 
  // Admin can do anything, others fail
  else if (role !== 'ADMIN') {
    throw new Error('Invalid status update operation for your role');
  }

  return await prisma.bookings.update({
    where: { id },
    data: { status }
  });
};

const getAllBookingsForAdmin = async () => {
  return await prisma.bookings.findMany({
    include: {
      student: { select: { name: true, email: true } },
      tutor: { include: { user: { select: { name: true } } } },
      payment: true,
    },
    orderBy: { createdAt: 'desc' }
  });
};

const getStudentStats = async (studentId: string) => {
  const total = await prisma.bookings.count({
    where: { studentId }
  });

  const pending = await prisma.bookings.count({
    where: { studentId, status: 'PENDING' }
  });

  const upcoming = await prisma.bookings.count({
    where: { studentId, status: 'CONFIRMED' }
  });

  const completed = await prisma.bookings.count({
    where: { studentId, status: 'COMPLETED' }
  });

  const cancelled = await prisma.bookings.count({
    where: { studentId, status: 'CANCELLED' }
  });

  const totalSpentRes = await prisma.payment.aggregate({
    where: {
      booking: { studentId },
      status: 'SUCCESS'
    },
    _sum: {
      amount: true
    }
  });

  const avgRatingRes = await prisma.reviews.aggregate({
    where: { studentId },
    _avg: { rating: true }
  });

  return {
    total,
    pending,
    upcoming,
    completed,
    cancelled,
    totalSpent: totalSpentRes._sum.amount ?? 0,
    avgRatingGiven: avgRatingRes._avg.rating ?? 0
  };
};

export const BookingService = {
  createBooking,
  getMyBookings,
  getBookingDetails,
  updateBookingStatus,
  getAllBookingsForAdmin,
  getStudentStats,
};
