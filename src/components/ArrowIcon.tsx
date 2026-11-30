type ArrowIconProps = { direction?: 'up-right' | 'down' };

export function ArrowIcon({ direction = 'up-right' }: ArrowIconProps) {
  return (
    <svg className="arrow-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {direction === 'down' ? <path d="M12 4v16m-6-6 6 6 6-6" /> : <path d="M5 19 19 5M7 5h12v12" />}
    </svg>
  );
}
