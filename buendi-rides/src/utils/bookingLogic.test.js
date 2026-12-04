import { describe, it, expect } from 'vitest';
import {
  generateSeatLayout,
  calculateBookingFare,
  parseTimeToMinutes,
} from './bookingLogic';

describe('Buendi-Rides Booking & Fare Logic', () => {
  it('generates seat labels clamped between 16 and 60 seats', () => {
    const standard = generateSeatLayout(40);
    expect(standard).toHaveLength(40);
    expect(standard[0]).toBe('1A');
    expect(standard[39]).toBe('10D');

    expect(generateSeatLayout(5)).toHaveLength(16);
    expect(generateSeatLayout(99)).toHaveLength(60);
  });

  it('calculates regular one-way fare with terminal fee', () => {
    const result = calculateBookingFare({
      unitPrice: 500,
      seatCount: 1,
      tripType: 'One-Way',
      discountType: 'none',
    });
    expect(result.totalBaseFare).toBe(500);
    expect(result.totalDiscount).toBe(0);
    expect(result.totalTerminalFee).toBe(25);
    expect(result.totalFare).toBe(525);
  });

  it('applies 20% PH student/senior/PWD discount for multiple seats', () => {
    const result = calculateBookingFare({
      unitPrice: 500,
      seatCount: 2,
      tripType: 'One-Way',
      discountType: 'student',
    });
    expect(result.totalBaseFare).toBe(1000);
    expect(result.totalDiscount).toBe(200);
    expect(result.totalTerminalFee).toBe(50);
    expect(result.totalFare).toBe(850);
  });

  it('doubles base fare and terminal fee for round-trip bookings', () => {
    const result = calculateBookingFare({
      unitPrice: 400,
      seatCount: 1,
      tripType: 'Round-Trip',
      discountType: 'senior',
    });
    // Base: 800, Discount (20%): 160, Fee: 50 -> Total: 690
    expect(result.totalBaseFare).toBe(800);
    expect(result.totalDiscount).toBe(160);
    expect(result.totalTerminalFee).toBe(50);
    expect(result.totalFare).toBe(690);
  });

  it('parses 12-hour departure strings into minutes correctly', () => {
    expect(parseTimeToMinutes('12:00 AM')).toBe(0);
    expect(parseTimeToMinutes('08:30 AM')).toBe(510);
    expect(parseTimeToMinutes('02:15 PM')).toBe(855);
  });
});