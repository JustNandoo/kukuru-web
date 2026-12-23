const P = {
  temp: <><path d="M14 4a2 2 0 0 0-4 0v10.5a4 4 0 1 0 4 0z" /><path d="M12 9v7" /></>,
  hum: <path d="M12 3s-6 6.6-6 11a6 6 0 0 0 12 0c0-4.4-6-11-6-11z" />,
  gas: <><path d="M3 8h11a3 3 0 1 0-3-3" /><path d="M3 12h16a3 3 0 1 1-3 3" /><path d="M3 16h7" /></>,
  motion: <path d="M3 12h4l3-7 4 14 3-7h4" />,
  fan: <><circle cx="12" cy="12" r="1.6" /><path d="M12 10.4c-1-4 1-7 3.5-6.5 2 .5 1.5 4.5-3.5 6.5zM13.6 12.4c4 0 6 3 4.5 5-1.3 1.6-4.6-.5-4.5-5zM10.6 13c-3 3-6.4 2.6-6.6.4-.2-2 3.6-3.2 6.6-.4z" /></>,
  buzzer: <><path d="M4 9h4l5-4v14l-5-4H4z" /><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11" /></>,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  snow: <><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7" /><path d="M9.5 4L12 6l2.5-2M9.5 20l2.5-2 2.5 2" /></>,
  alert: <><path d="M10.3 3.9L2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v4M12 17h.01" /></>,
  camera: <><path d="M3 8a2 2 0 0 1 2-2h2l1.5-2h7L17 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><circle cx="12" cy="13" r="3.5" /></>,
  cube: <><path d="M12 2l9 5v10l-9 5-9-5V7z" /><path d="M3 7l9 5 9-5M12 12v10" /></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></>,
  laptop: <><rect x="5" y="5" width="14" height="10" rx="1.5" /><path d="M2.5 19h19" /></>,
  bowl: <><path d="M3 12h18a9 9 0 0 1-5 8H8a9 9 0 0 1-5-8z" /><path d="M8 8.5h.01M12 6h.01M16 8.5h.01M12 9.5h.01" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
}
export const STATUS_ICON = { Optimal: 'check', Heat_Stress: 'sun', Cold_Risk: 'snow', Bahaya_Anomali: 'alert' }
export default function Icon({ name, size = 18, stroke = 2 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[name]}</svg>
}
