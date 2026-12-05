function BrandMark({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 40 40" role="img" aria-label="LifePilot mark" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="1" width="38" height="38" rx="12" fill="#176B4B" />
      <circle cx="20" cy="20" r="11.25" stroke="white" strokeOpacity=".72" strokeWidth="1.5" />
      <path d="M23.9 15.3 21.6 21l-5.5 3.7 2.2-5.8 5.6-3.6Z" fill="white" />
      <circle cx="20" cy="20" r="1.5" fill="#176B4B" />
      <path d="m26.9 10.2.5 1.5 1.5.5-1.5.5-.5 1.5-.5-1.5-1.5-.5 1.5-.5.5-1.5Z" fill="white" />
    </svg>
  );
}

export default BrandMark;
