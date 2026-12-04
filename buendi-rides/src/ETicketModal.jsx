import React from 'react';
import { QRCodeSVG } from 'qrcode.react';

export default function ETicketModal({ ticket, onClose }) {
  if (!ticket) return null;

  const qrPayload = JSON.stringify({
    ref: ticket.ref || ticket.refs?.join(','),
    passenger: ticket.passenger,
    operator: ticket.operator,
    destination: ticket.destination,
    date: ticket.date,
    seat: ticket.seat || ticket.seats?.join(','),
    tripType: ticket.tripType || 'One-Way',
  });

  function handlePrint() {
    window.print();
  }

  return (
    <div className="modal-backdrop no-print-bg" onClick={onClose} role="dialog" aria-modal="true">
      <div className="eticket-modal" onClick={(e) => e.stopPropagation()}>
        <div className="eticket-header">
          <div>
            <span className="eticket-brand">BUENDI-RIDES OFFICIAL E-TICKET</span>
            <h2 className="eticket-ref">{ticket.ref || ticket.refs?.join(', ')}</h2>
          </div>
          <button type="button" className="modal-close-btn no-print" onClick={onClose}>
            CLOSE
          </button>
        </div>

        <div className="eticket-body">
          <div className="eticket-info">
            <div className="eticket-row">
              <span>PASSENGER</span>
              <strong>{ticket.passenger}</strong>
            </div>
            <div className="eticket-row">
              <span>OPERATOR</span>
              <strong>{ticket.operator}</strong>
            </div>
            <div className="eticket-row">
              <span>ROUTE</span>
              <strong>Buendia (Gil Puyat) to {ticket.destination}</strong>
            </div>
            <div className="eticket-row">
              <span>TRIP TYPE</span>
              <strong>{ticket.tripType || 'One-Way'}</strong>
            </div>
            <div className="eticket-row">
              <span>DEPARTURE DATE</span>
              <strong>
                {ticket.date} {ticket.departure ? `| ${ticket.departure}` : ''}
              </strong>
            </div>
            {ticket.tripType === 'Round-Trip' && ticket.returnDate && (
              <div className="eticket-row">
                <span>RETURN DATE</span>
                <strong>{ticket.returnDate}</strong>
              </div>
            )}
            <div className="eticket-row">
              <span>SEAT(S)</span>
              <strong>{ticket.seat || ticket.seats?.join(', ')}</strong>
            </div>
            <div className="eticket-row">
              <span>PAYMENT</span>
              <strong>
                {ticket.paymentMethod || 'GCash'} — PHP{' '}
                {Number(ticket.totalFare ?? ticket.fare).toLocaleString()}
              </strong>
            </div>
            {ticket.discountType && ticket.discountType !== 'none' && (
              <div className="eticket-row">
                <span>DISCOUNT APPLIED</span>
                <strong>
                  {ticket.discountType.toUpperCase()} (ID: {ticket.discountIdRef || 'Verified at Gate'})
                </strong>
              </div>
            )}
          </div>

          <div className="eticket-qr-box">
            <QRCodeSVG value={qrPayload} size={156} level="M" includeMargin />
            <span className="qr-caption">SCAN AT BOARDING GATE</span>
          </div>
        </div>

        <div className="eticket-footer no-print">
          <button type="button" className="confirm-book-btn" onClick={handlePrint}>
            PRINT / SAVE AS PDF
          </button>
        </div>
      </div>
    </div>
  );
}