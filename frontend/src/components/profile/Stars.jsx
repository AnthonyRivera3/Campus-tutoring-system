// Star ratings (1-5). Styled in pages/Profile.css.

// Read-only stars, e.g. ★★★★☆ for 4. Screen readers hear "4 out of 5 stars".
export function StarDisplay({ rating }) {
  return (
    <span className="stars" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={n <= Math.round(rating) ? "star is-on" : "star"} aria-hidden="true">
          ★
        </span>
      ))}
    </span>
  );
}

// Star picker for a form. They're radio buttons underneath, so arrow keys
// and screen readers work like any other radio group.
export function StarInput({ name, value, onChange, disabled }) {
  return (
    <fieldset className="star-input" disabled={disabled}>
      <legend>Rating</legend>
      {[1, 2, 3, 4, 5].map((n) => (
        <label key={n} className={n <= value ? "star is-on" : "star"}>
          <input
            type="radio"
            name={name}
            value={n}
            checked={value === n}
            onChange={() => onChange(n)}
          />
          <span aria-hidden="true">★</span>
          <span className="visually-hidden">
            {n} star{n === 1 ? "" : "s"}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
