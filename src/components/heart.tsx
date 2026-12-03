// The heart symbol on a cardio exercise (Nate, 19 Nov; spec Section 2). It
// takes the text color of the place it sits in, so every skin colors it.
export function Heart({ className = '' }: { className?: string }) {
  return (
    <svg className={`heart ${className}`.trim()} width="1em" height="1em" viewBox="0 0 24 24" role="img" aria-label="Cardio" fill="currentColor">
      <path d="M12 21s-7.5-4.6-9.6-9.1C1 8.7 2.8 5 6.3 5c2.1 0 3.9 1.2 5.7 3.3C13.8 6.2 15.6 5 17.7 5c3.5 0 5.3 3.7 3.9 6.9C19.5 16.4 12 21 12 21z" />
    </svg>
  );
}

/** An exercise's name with the heart before it when it is cardio. */
export function ExName({ name, cardio }: { name: string; cardio?: boolean | null }) {
  return <>{cardio ? <><Heart />{' '}</> : null}{name}</>;
}

/** The same mark as plain text, for a place that holds only text (a drop-down choice). */
export const heartText = (name: string, cardio?: boolean | null) => (cardio ? `♥ ${name}` : name);
