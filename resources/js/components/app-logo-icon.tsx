import type { SVGAttributes } from 'react';

export default function AppLogoIcon(props: SVGAttributes<SVGElement>) {
    return (
        <svg
            aria-hidden="true"
            {...props}
            viewBox="0 0 64 64"
            xmlns="http://www.w3.org/2000/svg"
        >
            <rect width="64" height="64" rx="15" fill="#0369A1" />
            <path d="M26 13h12v13h13v12H38v13H26V38H13V26h13z" fill="#fff" />
        </svg>
    );
}
