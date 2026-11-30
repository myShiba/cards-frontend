type ShibaMarkProps = {
  className?: string;
  /** Colour behind the mark, used for the thin outline that separates the head from it. */
  outline?: string;
};

// The MyShiba mark: a flat Shiba Inu face in the breed's own colours
// (the red coat, the cream "urajiro" cheeks and brows, the black nose).
function ShibaMark({ className, outline = "transparent" }: ShibaMarkProps) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <g stroke={outline} strokeWidth="2" strokeLinejoin="round">
        <path d="M9 33 L13 5 L31 19 Z" fill="#D2652A" />
        <path d="M55 33 L51 5 L33 19 Z" fill="#D2652A" />
        <ellipse cx="32" cy="37" rx="24" ry="21" fill="#D2652A" />
      </g>
      <path d="M14.5 26 L16 11 L25 19 Z" fill="#F7E3C9" />
      <path d="M49.5 26 L48 11 L39 19 Z" fill="#F7E3C9" />
      <path d="M12 41 C16 34 24 35 32 39 C40 35 48 34 52 41 C50 52 42 58 32 58 C22 58 14 52 12 41 Z" fill="#FBF1E1" />
      <ellipse cx="23.5" cy="26.5" rx="3" ry="2" fill="#FBF1E1" />
      <ellipse cx="40.5" cy="26.5" rx="3" ry="2" fill="#FBF1E1" />
      <ellipse cx="24" cy="33" rx="2.4" ry="2.6" fill="#1F1A16" />
      <ellipse cx="40" cy="33" rx="2.4" ry="2.6" fill="#1F1A16" />
      <ellipse cx="32" cy="42" rx="3.8" ry="2.8" fill="#1F1A16" />
      <path d="M32 44.5 V47.5 M28 49 C30 50.5 32 49.5 32 47.5 C32 49.5 34 50.5 36 49" fill="none" stroke="#1F1A16" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export default ShibaMark;
