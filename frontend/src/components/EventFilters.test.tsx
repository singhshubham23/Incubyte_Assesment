import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EventFilters } from "./EventFilters";

describe("EventFilters", () => {
  it("submits all selected search criteria", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    render(<EventFilters onSearch={onSearch} />);

    await user.type(screen.getByLabelText(/event name/i), "Jazz");
    await user.type(screen.getByLabelText(/^venue$/i), "Riverside");
    await user.selectOptions(screen.getByLabelText(/category/i), "concert");
    fireEvent.change(screen.getByLabelText(/from date/i), { target: { value: "2027-01-10" } });
    fireEvent.change(screen.getByLabelText(/to date/i), { target: { value: "2027-01-11" } });
    await user.type(screen.getByLabelText(/minimum price/i), "500");
    await user.type(screen.getByLabelText(/maximum price/i), "1500");
    await user.click(screen.getByRole("button", { name: /show events/i }));

    expect(onSearch).toHaveBeenCalledWith({
      name: "Jazz",
      venue: "Riverside",
      category: "concert",
      from: "2027-01-10",
      to: "2027-01-11",
      minPrice: "500",
      maxPrice: "1500",
    });
  });

  it("clears every filter and requests the unfiltered event list", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    render(<EventFilters onSearch={onSearch} />);
    await user.type(screen.getByLabelText(/event name/i), "Jazz");
    await user.click(screen.getByRole("button", { name: /clear filters/i }));

    expect(screen.getByLabelText(/event name/i)).toHaveValue("");
    expect(onSearch).toHaveBeenCalledWith({});
  });
});
