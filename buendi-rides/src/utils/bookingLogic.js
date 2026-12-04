export const TERMINAL_FEE = 25;
export const DISCOUNT_RATE = 0.2;

export function generateSeatLayout(totalSeats = 40) {
  const cols = ['A', 'B', 'C', 'D'];
  const seats = [];
  const count = Math.max(16, Math.min(60, Number(totalSeats) || 40));

  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / 4) + 1;
    const col = cols[i % 4];
    seats.push(`${row}${col}`);
  }
  return seats;
}

export function calculateBookingFare({
  unitPrice = 0,
  seatCount = 1,
  tripType = 'One-Way',
  discountType = 'none',
}) {
  const price = Math.max(0, Number(unitPrice) || 0);
  const seats = Math.max(1, Number(seatCount) || 1);
  const multiplier = tripType === 'Round-Trip' ? 2 : 1;

  const baseFarePerSeat = price * multiplier;
  const discountPerSeat =
    discountType !== 'none' ? Math.round(baseFarePerSeat * DISCOUNT_RATE) : 0;
  const feePerSeat = baseFarePerSeat > 0 ? TERMINAL_FEE * multiplier : 0;
  const farePerSeat = baseFarePerSeat - discountPerSeat + feePerSeat;

  return {
    farePerSeat,
    totalBaseFare: baseFarePerSeat * seats,
    totalDiscount: discountPerSeat * seats,
    totalTerminalFee: feePerSeat * seats,
    totalFare: farePerSeat * seats,
  };
}

export function parseTimeToMinutes(timeStr) {
  if (!timeStr) return 0;
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return 0;
  let hours = parseInt(match[1], 10);
  const mins = parseInt(match[2], 10);
  const period = match[3].toUpperCase();
  if (period === 'PM' && hours !== 12) hours += 12;
  if (period === 'AM' && hours === 12) hours = 0;
  return hours * 60 + mins;
}