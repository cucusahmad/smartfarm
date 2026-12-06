"use client";

import { useId } from "react";

export function PumpIllustration({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg className={className} viewBox="0 0 144 112" aria-hidden="true">
      <defs>
        <linearGradient id={id + "-motor"} x2="0" y2="1">
          <stop stopColor="#43A27F" />
          <stop offset="1" stopColor="#145442" />
        </linearGradient>
        <linearGradient id={id + "-housing"} x2="1" y2="1">
          <stop stopColor="#7AC4B4" />
          <stop offset=".56" stopColor="#347E72" />
          <stop offset="1" stopColor="#164C47" />
        </linearGradient>
      </defs>
      <ellipse cx="73" cy="95" rx="54" ry="6" fill="#16352A" opacity=".1" />
      <path d="M34 81h13l-3 10H28zm49 0h16l5 10H80z" fill="#244B45" />
      <rect x="22" y="89" width="89" height="6" rx="3" fill="#28534A" />
      <path d="M80 49V29a9 9 0 0 1 9-9h21v14H96v15" fill="#589B91" stroke="#326C65" strokeWidth="2" />
      <rect x="108" y="17" width="7" height="20" rx="2" fill="#2C6E65" />
      <rect x="33" y="43" width="29" height="10" rx="3" fill="#204E42" />
      <rect x="17" y="51" width="66" height="32" rx="14" fill={`url(#${id}-motor)`} />
      <path d="M22 58h47m-49 6h49m-49 6h49m-46 6h46" stroke="#B5E3CE" strokeOpacity=".55" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M96 59h29v16H96z" fill="#6AAC9F" stroke="#34776D" strokeWidth="2" />
      <rect x="123" y="56" width="6" height="22" rx="2" fill="#2D6B63" />
      <circle cx="83" cy="67" r="24" fill={`url(#${id}-housing)`} />
      <circle cx="83" cy="67" r="17" fill="#2B6D65" stroke="#A6D9CB" />
      <circle cx="83" cy="67" r="12" fill="#195C53" />
      <path d="M83 59c-2 4-5 6-5 9a5 5 0 0 0 10 0c0-3-3-5-5-9Z" fill="#DBF4EC" />
      <path d="M83 46v1m0 40v1M62 67h1m40 0h1" stroke="#D1EFE4" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

