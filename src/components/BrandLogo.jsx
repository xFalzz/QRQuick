export default function BrandLogo({ size = 34 }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 36 36"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className="shrink-0"
        >
            <rect width="36" height="36" rx="9" fill="#1D4ED8" />
            {/* Registration corners */}
            <rect x="7" y="7" width="8.5" height="8.5" rx="2" stroke="#FFFFFF" strokeWidth="2.2" />
            <rect x="9.75" y="9.75" width="3" height="3" rx="0.6" fill="#FFFFFF" />
            <rect x="20.5" y="7" width="8.5" height="8.5" rx="2" stroke="#FFFFFF" strokeWidth="2.2" />
            <rect x="23.25" y="9.75" width="3" height="3" rx="0.6" fill="#FFFFFF" />
            <rect x="7" y="20.5" width="8.5" height="8.5" rx="2" stroke="#FFFFFF" strokeWidth="2.2" />
            <rect x="9.75" y="23.25" width="3" height="3" rx="0.6" fill="#FFFFFF" />
            {/* Signature Quick Bolt / Link Vector */}
            <path
                d="M21 20.5H27.5V27M27.5 20.5L20.5 27.5"
                stroke="#FFFFFF"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}
