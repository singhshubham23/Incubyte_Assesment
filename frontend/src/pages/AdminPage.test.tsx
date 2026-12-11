import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminPage } from "./AdminPage";

const future = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
const event = {
  id: 1,
  eventCode: "GATH-001",
  name: "Afterglow",
  venue: "The Foundry",
  category: "concert",
  startsAt: future,
  ticketPrice: 1299,
  seatsAvailable: 100,
};

describe("AdminPage", () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  let events: typeof event[];

  beforeEach(() => {
    events = [{ ...event }];
    fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input);
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      if (path === "/api/events" && init?.method === "POST") {
        const created = {
          ...body,
          id: events.length + 1,
          seatsAvailable: body.seatsAvailable,
        };
        events.push(created);
        return { ok: true, status: 201, json: async () => ({ event: created }) };
      }
      if (path === "/api/events") {
        return {
          ok: true,
          status: 200,
          json: async () => ({ events: events.map((item) => ({ ...item })) }),
        };
      }
      if (init?.method === "PUT") {
        const id = Number(path.split("/").pop());
        const index = events.findIndex((item) => item.id === id);
        events[index] = { ...events[index], ...body };
        return { ok: true, status: 200, json: async () => ({ event: events[index] }) };
      }
      if (init?.method === "DELETE") {
        const id = Number(path.split("/").pop());
        events = events.filter((item) => item.id !== id);
        return { ok: true, status: 204, json: async () => undefined };
      }
      if (path.endsWith("/add-seats")) {
        const id = Number(path.split("/")[3]);
        const selected = events.find((item) => item.id === id)!;
        selected.seatsAvailable += body.seats;
        return { ok: true, status: 200, json: async () => ({ event: selected }) };
      }
      return { ok: false, status: 404, json: async () => ({ error: "Not found" }) };
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("confirm", vi.fn(() => true));
  });

  it("creates an event and refreshes the admin lineup", async () => {
    const user = userEvent.setup();
    render(<AdminPage token="admin-token" />);
    await screen.findByRole("heading", { name: "Afterglow" });

    const form = document.querySelector<HTMLFormElement>(".admin-create__form")!;
    await user.type(within(form).getByLabelText(/event code/i), "GATH-002");
    await user.type(within(form).getByLabelText(/event name/i), "Studio Open Night");
    await user.type(within(form).getByLabelText(/^venue$/i), "The Workshop");
    await user.selectOptions(within(form).getByLabelText(/category/i), "theatre");
    fireEvent.change(within(form).getByLabelText(/starts at/i), {
      target: { value: "2027-01-15T19:00" },
    });
    await user.type(within(form).getByLabelText(/ticket price/i), "650");
    await user.type(within(form).getByLabelText(/seats available/i), "80");
    await user.click(screen.getByRole("button", { name: /add event/i }));

    expect(await screen.findByRole("status")).toHaveTextContent(/event is on the calendar/i);
    expect(await screen.findByRole("heading", { name: "Studio Open Night" })).toBeInTheDocument();
    const createRequest = fetchMock.mock.calls.find(
      ([path, options]) => path === "/api/events" && options?.method === "POST",
    );
    expect(JSON.parse(String(createRequest?.[1]?.body))).toMatchObject({
      eventCode: "GATH-002",
      name: "Studio Open Night",
      venue: "The Workshop",
      category: "theatre",
      ticketPrice: 650,
      seatsAvailable: 80,
    });
  });

  it("adds seats using the management controls and refreshes available inventory", async () => {
    const user = userEvent.setup();
    render(<AdminPage token="admin-token" />);
    const card = (await screen.findByRole("heading", { name: "Afterglow" })).closest("article")!;

    await user.clear(within(card).getByLabelText(/seats to add to afterglow/i));
    await user.type(within(card).getByLabelText(/seats to add to afterglow/i), "25");
    await user.click(within(card).getByRole("button", { name: /add seats/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/events/1/add-seats",
        expect.objectContaining({ method: "POST" }),
      );
    });
    expect(within(card).getByText(/125 seats/)).toBeInTheDocument();
  });

  it("updates and deletes an event from its management card", async () => {
    const user = userEvent.setup();
    render(<AdminPage token="admin-token" />);
    const card = (await screen.findByRole("heading", { name: "Afterglow" })).closest("article")!;

    await user.clear(within(card).getByLabelText(/^Name$/i));
    await user.type(within(card).getByLabelText(/^Name$/i), "Afterglow Reprise");
    await user.click(within(card).getByRole("button", { name: /save changes/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/events/1",
        expect.objectContaining({ method: "PUT" }),
      );
    });
    expect(await screen.findByRole("heading", { name: "Afterglow Reprise" })).toBeInTheDocument();

    await user.click(within(card).getByRole("button", { name: /delete/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/events/1",
        expect.objectContaining({ method: "DELETE" }),
      );
    });
    expect(await screen.findByText(/no upcoming events yet/i)).toBeInTheDocument();
  });
});
