export function BrandLogo({ className = "brand-mark" }) {
  return (
    <div className={className} aria-hidden="true">
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path
          fill="#263386"
          d="M89.8 34.8 A41 41 0 1 0 88.4 86.9 Q74.5 73 74.5 60 A17 17 0 1 0 69.5 72 Q75 77 77.2 81.9 A29.5 29.5 0 1 1 80.7 41.8 Z"
        />
        <path
          fill="#18B2B1"
          d="M94 46 Q83 60 94 74 L103.8 61.2 Q104.8 60 103.8 58.8 Z"
        />
      </svg>
    </div>
  );
}
