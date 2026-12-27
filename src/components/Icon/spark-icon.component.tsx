/**
 * SparkPay's own menu icons for the modern look (V-16). Every shape leans like
 * the bolt in the logo. `solid` carries the meaning; `soft` is the lighter
 * half behind it; `line` is drawn as a stroke.
 */
type Drawing = { soft?: string; solid?: string; line?: string };

export const sparkIcons = {
  'layout-dashboard': {
    solid: 'M5.7 3h5.6l-1.9 10.5H3.8zM14.4 11h5.6l-1.8 10h-5.6z',
    soft: 'M14 3h7.4l-1 5.5h-7.4zM3.4 16h5.6l-.9 5H2.5z',
  },
  building: {
    solid:
      'M3 21V7.6L13 3v18H9.7v-4.6H6.3V21zM6 9.9v2.3l1.8-.6V9.3zM9.2 8.8v2.3l1.8-.6V8.2z',
    soft: 'M14.6 21V9.2L21 12v9z',
  },
  users: {
    solid:
      'M9.6 3.4a3.9 3.9 0 1 1 0 7.8 3.9 3.9 0 0 1 0-7.8zM5.2 13h9.6l1.7 8H1.6z',
    soft: 'M16.4 5.2a3.1 3.1 0 1 1-1 6 6 6 0 0 0 1-6zM16.8 13h3.6l2 7h-4z',
  },
  'circle-check': {
    soft: 'M5.4 3h15.1l-2.6 18H2.8z',
    line: 'M7.6 12.4l3 3.1 5.6-7',
  },
  'message-circle': {
    solid:
      'M4.6 3.5h17L19.4 16h-8.1l-5 5 .7-5H2.4zM8 7.4l-.3 1.9h9.6l.3-1.9zM7.4 11l-.3 1.9h6l.3-1.9z',
  },
  'calendar-event': {
    solid:
      'M8.4 2.4h2.2l-.3 2.2H8.1zM15.6 2.4h2.2l-.3 2.2h-2.2zM5 4.6h16l-.7 4.4H4.3zM12.8 14h4l-.5 3.4h-4z',
    soft: 'M4 10.4h16l-1.6 10.4H2.4z',
  },
  speakerphone: {
    solid: 'M3.6 9.3L15.8 3l-1.5 15.4L3 14.8zM5 16.8l3.7 1.2.6 3.4H6z',
    soft: 'M18.2 6.6l2.6-1.7.9 1.5-2.6 1.7zM18 10.3h3.7v1.8h-3.8zM17.6 14l2.8 1.5-.8 1.6-2.7-1.5z',
  },
  clock: {
    soft: 'M12 2.8a9.2 9.2 0 1 1 0 18.4 9.2 9.2 0 0 1 0-18.4z',
    line: 'M13.2 6.8L11.8 13l4.2 2.6',
  },
  cash: {
    soft: 'M4.4 5.4h18l-2.2 13.2h-18z',
    solid:
      'M12.3 8.4a3.6 3.6 0 1 1 0 7.2 3.6 3.6 0 0 1 0-7.2zM6.4 7.6h2.2l-.3 2.2H6.1zM16.2 14.2h2.2l-.3 2.2h-2.2z',
  },
  coins: {
    solid: 'M4.8 4h9.4l-.8 4.4H4zM3.7 10h9.4l-.8 4.4H2.9z',
    soft: 'M11.8 13.4h9.4l-.6 3.4h-9.4zM10.9 18.2h9.4l-.5 2.8h-9.4z',
  },
  'receipt-2': {
    soft: 'M5.8 2.6h15l-2.4 18.8-2.6-1.7-2.7 1.7-2.5-1.7-2.7 1.7-2.4-1.7-2.2 1.1z',
    line: 'M9 15.4l1-8 4.4 8 1-8M7.8 10.3h9.4M7.4 12.9h9.4',
  },
  'building-bank': {
    solid: 'M12.6 2.6l9 4.9-.3 2H2.6l.3-2zM3 18.4h18.2l-.4 3H2.6z',
    soft: 'M5.6 11h2.8l-.7 6H4.9zM11 11h2.8l-.7 6h-2.8zM16.4 11h2.8l-.7 6h-2.8z',
  },
  'arrows-exchange': {
    solid: 'M4.4 6h11l.4-3.2L21.6 8l-6.9 5.2.4-3.4H3.9z',
    soft: 'M19.6 18h-11l-.4 3.2L2.4 16l6.9-5.2-.4 3.4h11.2z',
  },
  'user-cog': {
    solid:
      'M7.8 8.2a5.3 5.3 0 1 1-.1 10.6 5.3 5.3 0 0 1 .1-10.6zM7.8 11.4a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 0 0 0-4.2z',
    soft: 'M11.2 8.2L18.4 2h3.2l-.5 3.7-2.2.4-.4 2.3-2.3.3-.4 2.2-1.8 1.4a6.8 6.8 0 0 0-2.8-4.1z',
  },
  'shield-check': {
    soft: 'M5.4 2.8h12.8l-.9 6.4a6.3 6.3 0 0 0-6.6 10.4l-.2 1.6H3z',
    line: 'M14.6 11.6a3.6 3.6 0 1 1 0 7.2 3.6 3.6 0 0 1 0-7.2zM17.4 17.8l3.4 3.4M8.4 6.8h6',
  },
  briefcase: {
    solid:
      'M8.8 6.6l.7-3.8h7.4l-.7 3.8h5.4l-.9 5H2.6l.9-5zm2.4 0h2.7l.3-1.7h-2.7z',
    soft: 'M2.4 13.4h7.8l-.3 1.9h3.4l.3-1.9h7.2L19.6 20.6H1.8z',
  },
  folder: {
    soft: 'M4.4 3.8h6l1.6 2.6h8.4l-.4 2.4H3.6z',
    solid: 'M3.4 10.4h18.4l-2 10H1.8zM8 14.2l-.3 1.8h7.2l.3-1.8z',
  },
  'user-plus': {
    solid:
      'M9.4 3.2a3.9 3.9 0 1 1 0 7.8 3.9 3.9 0 0 1 0-7.8zM5 12.8h8.4l1.6 8H1.4z',
    soft: 'M18.2 6.4h2.2l-.4 2.7h2.7l-.4 2.2h-2.7l-.4 2.7H17l.4-2.7h-2.7l.4-2.2h2.7z',
  },
  'door-exit': {
    solid: 'M4.6 3h9.2l-2.6 18H2zM9.4 11l-.3 2.2h1.6L11 11z',
    line: 'M14.4 12h6.4M18 8.6l3.2 3.4-4 3.4',
  },
  eye: {
    soft: 'M5.4 5h16l-2 14h-16z',
    line: 'M7.2 12c2.2-4 7.6-4 9.6 0-2.2 4-7.6 4-9.6 0M12 11.4v1.2',
  },
  'circle-plus': {
    soft: 'M5.6 3.4h15l-2.4 17.2h-15z',
    line: 'M12.6 7.8l-1.2 8.4M7.8 12h8.4',
  },
  'file-invoice': {
    solid: 'M15.6 2.6l5.4 5h-6.2z',
    soft: 'M5.6 2.6h8.2l-1 6.8h8l-1.7 12H2.8z',
    line: 'M7.2 13h8.8M6.7 16.8h5',
  },
} as const;

export type SparkIconName = keyof typeof sparkIcons;

export const SparkIcon = ({ name }: { name: SparkIconName }) => {
  const { soft, solid, line }: Drawing = sparkIcons[name];

  return (
    <svg width={24} height={24} viewBox="0 0 24 24" fill="none" aria-hidden>
      {soft && <path d={soft} fill="currentColor" opacity={0.32} />}
      {solid && <path d={solid} fill="currentColor" fillRule="evenodd" />}
      {line && (
        <path
          d={line}
          stroke="currentColor"
          strokeWidth={2.1}
          strokeLinejoin="bevel"
        />
      )}
    </svg>
  );
};

/** An unwritten ledger page, for lists with nothing in them yet. */
export const SparkEmptySheet = () => (
  <svg width={88} height={72} viewBox="0 0 88 72" fill="none" aria-hidden>
    <path d="M34 4h46L68 60H22z" fill="var(--panel)" />
    <path d="M22 12h46L56 68H10z" fill="var(--surface)" />
    <path
      d="M22 12h46L56 68H10z"
      stroke="var(--heading)"
      strokeWidth={2}
      strokeLinejoin="bevel"
    />
    <path d="M27.4 21h31l-1 5h-31z" fill="var(--heading)" />
    <path
      d="M24.4 36h30M22.4 45h30M20.4 54h30"
      stroke="var(--underline)"
      strokeWidth={2}
    />
  </svg>
);
