export type User = {
  id: number;
  name: string;
  email: string;
  role: "user" | "admin";
};

export type EventItem = {
  id: number;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: number;
  seatsAvailable: number;
};

export type Booking = {
  id: number;
  userId: number;
  eventId: number;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: "confirmed" | "cancelled";
  event: EventItem;
};
