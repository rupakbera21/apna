import React, { useContext, useId } from "react";
import { Look } from "./HomeLook";

// A moving postcard with a separate sky, neighbourhood and foreground.
export const Street = React.memo(function Street() {
  const locale = useContext(Look),
    id = useId().replace(/:/g, "");
  const bridge = locale === "bn-IN",
    coast = ["ta-IN", "ml-IN", "or-IN", "en-IN"].includes(locale);
  const dusk = locale === "en-IN";
  return (
    <svg
      viewBox="0 0 420 175"
      preserveAspectRatio="xMidYMax slice"
      className="street"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop
            stopColor={
              dusk
                ? "#656597"
                : bridge
                  ? "#8cbfbf"
                  : coast
                    ? "#97d6cc"
                    : "#ffbb78"
            }
          />
          <stop offset="1" stopColor="#ffe7ab" />
        </linearGradient>
      </defs>
      <path fill={"url(#" + id + ")"} d="M0 0h420v175H0z" />
      <circle cx="304" cy="65" r="37" fill="#fff4c5" />
      <g
        className="sky-drift"
        stroke="#fff9e8"
        strokeWidth="5"
        strokeLinecap="round"
        opacity=".7"
      >
        <path d="M57 41h87m-61-7h35m113 16h45m62-22h84" />
      </g>
      <g fill="none" stroke="#583c38" strokeWidth="1.7" className="sky-flock">
        <path d="M115 66q6-4 10 3q2-8 9-7m7-8q4-3 8 2q1-6 6-6" />
      </g>
      <path
        fill="var(--primary)"
        opacity=".22"
        d="M0 120Q48 62 124 102T250 97T420 82V175H0Z"
      />
      {locale === "pa-IN" ? (
        <g>
          <path fill="#718435" d="M0 105Q110 51 266 99L420 79V135H0Z" />
          <path fill="#e1b32d" d="M0 84Q180 115 420 95V135H0Z" />
          {[44, 115, 355].map((x) => (
            <g key={x} transform={"translate(" + x + " 0)"} fill="#435126">
              <rect x="-3" y="54" width="6" height="53" />
              <ellipse cy="61" rx="10" ry="29" />
            </g>
          ))}
          {Array.from({ length: 37 }, (_, i) => (
            <path
              key={i}
              stroke="#ffec81"
              strokeWidth="4"
              strokeLinecap="round"
              d={"M" + i * 12 + " " + (110 + ((i * 13) % 17)) + "l4 -6"}
            />
          ))}
        </g>
      ) : locale === "te-IN" ? (
        <g fill="#974838">
          {[28, 308].map((x) => (
            <g key={x} transform={"translate(" + x + " 0)"}>
              <path
                fillRule="evenodd"
                d="M0 130V70H84V130H68V112Q68 94 42 81Q16 94 16 112V130Z"
              />
              {[3, 81].map((t) => (
                <g key={t} transform={"translate(" + t + " 0)"}>
                  <path d="M-7 130V44H7V130M-10 41Q-11 30 0 24Q11 30 10 41Z" />
                  <path
                    stroke="#ffd89e"
                    strokeWidth="3"
                    d="M-10 51H10M-10 62H10M-10 82H10"
                  />
                </g>
              ))}
            </g>
          ))}
        </g>
      ) : locale === "mr-IN" || locale === "gu-IN" || locale === "kn-IN" ? (
        <g fill="var(--primary)">
          {[0, 52, 104, 260, 312, 364, 416].map((x, i) => (
            <g
              key={x}
              transform={"translate(" + x + " " + (i % 2 ? 64 : 78) + ")"}
            >
              <path opacity=".83" d="M0 68V4H52V68Z" />
              <path
                fill={locale === "gu-IN" ? "#ba6338" : "#a14037"}
                d={
                  locale === "kn-IN"
                    ? "M-4 4Q8 3 26 -22Q44 3 56 4Z"
                    : "M-4 4L26 -13L56 4Z"
                }
              />
              <path fill="#ffd99e" d="M7 23V10H21V23ZM31 23V10H45V23Z" />
              <path stroke="#ffd99e" strokeWidth="2" d="M4 29H48M4 33H48" />
              {locale === "mr-IN" && (
                <path
                  stroke="#dc6590"
                  strokeWidth="9"
                  strokeDasharray="3 3"
                  d="M4 5Q19 20 45 4"
                />
              )}
              {locale === "gu-IN" && (
                <path fill="#ffd99e" d="M0 4L8 15L16 4L24 15L32 4L40 15L48 4" />
              )}
            </g>
          ))}
        </g>
      ) : bridge ? (
        <g stroke="#23475e" strokeWidth="3" fill="none">
          <path d="M-10 110L55 52 125 92H300L375 49 440 112M0 108H420M0 114H420M44 134L55 52 68 134M364 134L375 49 387 134" />
          {Array.from({ length: 13 }, (_, i) => (
            <path
              key={i}
              transform={"translate(" + (57 + i * 24) + " 0)"}
              d="M0 108l12-17 12 17"
              strokeWidth="1.6"
            />
          ))}
        </g>
      ) : coast ? (
        <g fill="#22574e">
          {[25, 77, 358, 396].map((x, i) => (
            <g
              key={x}
              transform={
                "translate(" +
                x +
                " " +
                (i % 2 ? 76 : 49) +
                ") rotate(" +
                (i % 2 ? 8 : -9) +
                ")"
              }
            >
              <path d="M-4 103Q9 32 0 0Q18 35 6 103M0 0Q-28 -27 -46 4Q-17 -5 0 0Q-32 -1 -31 27Q-18 7 0 0Q-1 -35 -21 -37Q-4 -29 0 0Q27 -39 46 -14Q23 -18 0 0Q32 -10 38 23Q22 5 0 0" />
            </g>
          ))}
        </g>
      ) : (
        <g fill="#ad5036">
          {[0, 42, 84, 126, 294, 336, 378, 420].map((x, i) => (
            <g
              key={x}
              transform={"translate(" + x + " " + (i % 3 === 1 ? 66 : 86) + ")"}
            >
              <path d="M-20 90V10H20V90M-21 7Q-20 -7 0 -17Q20 -7 21 7Z" />
              <path d="M0 -23v12" stroke="#ad5036" strokeWidth="2" />
              {[-12, 0, 12].map((v) => (
                <path
                  key={v}
                  transform={"translate(" + v + " 0)"}
                  fill="#ffda93"
                  d="M-4 34V21Q0 12 4 21V34Z"
                />
              ))}
            </g>
          ))}
        </g>
      )}
      {(locale === "hi-IN" || locale === "gu-IN") && (
        <g className="paper-kite">
          <path
            d="M365 30Q372 55 337 70T319 114"
            fill="none"
            stroke="#824037"
            strokeWidth=".9"
          />
          <path fill="#b6294e" d="M365 30l-15-8 6-16 15 8Z" />
          <path fill="#fff2c5" d="M365 30l-15-8 10-4Z M356 6l15 8-11 4Z" />
          <path d="m365 30-1 7 7-3Z" fill="#4a447f" />
        </g>
      )}
      {bridge && (
        <g
          stroke="#f7fffb"
          opacity=".64"
          strokeLinecap="round"
          strokeWidth="1.35"
        >
          {Array.from({ length: 27 }, (_, i) => (
            <path
              className="monsoon-drop"
              key={i}
              d={"M" + ((i * 89) % 425) + " " + ((i * 29) % 106) + "l-3 8"}
              style={{ animationDelay: -(i % 9) * 0.23 + "s" }}
            />
          ))}
        </g>
      )}
      {coast && (
        <g>
          <path d="M0 110h420v20H0z" fill="#348586" opacity=".76" />
          <path
            d="M15 116h60m-22 7h50m169-7h24m8 6h90"
            stroke="#ffedb3"
            opacity=".8"
            strokeWidth="1.6"
          />
          <g className="morning-sail">
            <path fill="#853a2a" d="M285 114h49l-9 7h-32Z" />
            <path d="M307 114V81" stroke="#423130" strokeWidth="2" />
            {locale === "ml-IN" ? (
              <path fill="#bc7133" d="M290 114Q290 86 314 94Q330 95 330 114Z" />
            ) : (
              <path d="M310 84v27h21Z" fill="#fff6dd" />
            )}
            {locale !== "ml-IN" && <path d="M304 91v20h-15Z" fill="#f58945" />}
          </g>
        </g>
      )}
      <path d="M0 130H420V175H0Z" fill="var(--primary)" />
      <path
        d="M0 159H420"
        stroke="#ffeda8"
        strokeDasharray="23 14"
        opacity=".45"
      />
      <g className="rickshaw">
        <g transform="translate(0 116)">
          <path fill="#ffc348" d="M0 22V8Q0 0 7 0H37L46 19V26H0Z" />
          <path d="M4 6h19v11H4Zm24 0h8l5 11H28Z" fill="#283b40" />
          <path d="M0 18H46V28H0Z" fill="#e25c35" />
          {[10, 36].map((x) => (
            <circle
              key={x}
              cx={x}
              cy={28}
              r="5"
              stroke="#202d28"
              strokeWidth="4"
              fill="#ffecae"
            />
          ))}
        </g>
      </g>
    </svg>
  );
});
