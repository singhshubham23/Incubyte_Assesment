import { useState, type FormEvent } from "react";

export type EventFiltersValue = {
  name?: string;
  venue?: string;
  category?: string;
  from?: string;
  to?: string;
  minPrice?: string;
  maxPrice?: string;
};

const emptyFilters = {
  name: "",
  venue: "",
  category: "",
  from: "",
  to: "",
  minPrice: "",
  maxPrice: "",
};

type Props = {
  onSearch: (filters: EventFiltersValue) => void;
};

export function EventFilters({ onSearch }: Props) {
  const [values, setValues] = useState(emptyFilters);

  function update(field: keyof typeof emptyFilters, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const activeFilters = Object.fromEntries(
      Object.entries(values).filter(([, value]) => value.trim() !== ""),
    ) as EventFiltersValue;
    onSearch(activeFilters);
  }

  function clear() {
    setValues(emptyFilters);
    onSearch({});
  }

  return (
    <form className="filter-panel" onSubmit={submit}>
      <label className="form-field">
        <span>Event name</span>
        <input value={values.name} onChange={(event) => update("name", event.target.value)} />
      </label>
      <label className="form-field">
        <span>Venue</span>
        <input value={values.venue} onChange={(event) => update("venue", event.target.value)} />
      </label>
      <label className="form-field">
        <span>Category</span>
        <select value={values.category} onChange={(event) => update("category", event.target.value)}>
          <option value="">All categories</option>
          <option value="concert">Concert</option>
          <option value="conference">Conference</option>
          <option value="sports">Sports</option>
          <option value="theatre">Theatre</option>
        </select>
      </label>
      <label className="form-field">
        <span>From date</span>
        <input type="date" value={values.from} onChange={(event) => update("from", event.target.value)} />
      </label>
      <label className="form-field">
        <span>To date</span>
        <input type="date" value={values.to} onChange={(event) => update("to", event.target.value)} />
      </label>
      <label className="form-field">
        <span>Minimum price</span>
        <input type="number" min="0" value={values.minPrice} onChange={(event) => update("minPrice", event.target.value)} />
      </label>
      <label className="form-field">
        <span>Maximum price</span>
        <input type="number" min="0" value={values.maxPrice} onChange={(event) => update("maxPrice", event.target.value)} />
      </label>
      <div className="filter-panel__actions">
        <button type="submit" className="button button--primary">Show events</button>
        <button type="button" className="button button--quiet" onClick={clear}>Clear filters</button>
      </div>
    </form>
  );
}
