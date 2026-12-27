import type { DemoFamilyConfig } from "@/lib/demo-families";

export function WindowDetail({
  scene,
}: {
  scene: DemoFamilyConfig["sceneClass"];
}) {
  return (
    <svg
      className="window-detail"
      viewBox="0 0 150 180"
      preserveAspectRatio="none"
      fill="none"
    >
      <g
        className="home-birds"
        stroke="#482138"
        opacity=".68"
        strokeLinecap="round"
        strokeWidth="1.45"
      >
        <path d="M30 44q6-2 10 4q1-6 7-7M51 34q4-1 7 3q1-4 5-5" />
      </g>
      {scene === "apna-scene-chatterjee" ? (
        <g stroke="#28475b" opacity=".64">
          <path
            d="M0 78L22 44L58 65H110L143 42L150 62M0 79H150M0 82H150"
            strokeWidth="2.6"
          />
          <path d="M14 79L22 44L31 79M21 46V80M31 79L39 54L49 79L57 65L68 79L79 65L90 79L100 65L109 79L119 59L130 79L143 42V79" />
          <path d="M0 89h150v91H0" fill="#426679" />
          <path
            d="M0 94h21m-15 8h16m99-6h26m-18 8h19"
            stroke="#ffdda2"
            strokeWidth="2"
          />
        </g>
      ) : scene === "apna-scene-iyer" ? (
        <g fill="#4d344b" opacity=".78">
          <path d="M-4 146Q22 99 23 62Q26 103 5 153M23 62Q8 34 -17 53Q7 51 23 62Q16 40 26 29Q24 43 23 62Q35 32 55 45Q38 45 23 62Q45 51 55 68Q37 60 23 62Q48 67 43 86Q36 72 23 62Q0 64 -3 84Q1 60 23 62" />
          <path d="M104 160v-51h17V95h5V84h4V74l5-9 5 9v10h4v11h5v70" />
        </g>
      ) : (
        <g fill="#b15434" opacity=".8">
          {[5, 31, 115, 142].map((x, i) => (
            <g
              key={x}
              transform={"translate(" + x + " " + (i % 2 ? 80 : 65) + ")"}
            >
              <path d="M-13 7Q-13 -1 0 -7Q13 0 13 7ZM-11 9h22v9h-3v-7H4v7h-3v-7h-3v7h-3v-7h-4v7h-3ZM-14 19h28v90h-28Z" />
              <path d="M0 -12v7" stroke="#b15434" strokeWidth="2" />
              <path d="M-6 28v7m6-7v7m6-7v7" stroke="#ffcd78" strokeWidth="3" />
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}
