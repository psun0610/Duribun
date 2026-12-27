const foods = {
    cookie: <>
      <path fill="#e69a4c" d="M54 30Q62 34 57 44T43 57Q32 62 20 56T6 36Q3 23 15 13Q25 4 39 7L44 11Q39 23 54 30Z"/>
      <path fill="#ffce7f" d="M56 31Q56 42 46 49Q31 59 17 49Q3 39 9 23Q12 13 24 8Q32 5 41 8Q39 18 48 18Q46 29 56 31Z"/>
      <path d="M14 25Q19 13 32 12" stroke="#ffe5a9" strokeWidth="4" fill="none"/>
      <g fill="#975434" strokeWidth="2.2"><path d="M20 24l6-2 3 6-6 4-5-4Z"/><path d="M36 35l5-4 5 5-4 5-6-1Z"/><path d="M23 43l4-5 5 5-2 4-5 1Z"/>
      <circle cx="34" cy="18" r="2"/><circle cx="15" cy="36" r="1.6"/><circle cx="56" cy="12" r="2.5"/></g>
      <path d="M60 20l-1 1" strokeWidth="4"/>
    </>,
    milk: <>
      <path d="M22 15V8H42V15L48 25V54Q48 59 43 59H21Q16 59 16 54V25Z" fill="#f4fcff"/>
      <path d="M20 28Q26 25 32 28T44 28V54H20Z" stroke="none" fill="#cdeafb"/>
      <rect x="20" y="5" width="24" height="10" rx="4" fill="#78c5fa"/>
      <path d="M32 46C16 36 28 30 32 36C36 30 48 36 32 46Z" fill="#ff93a5" strokeWidth="2"/>
      <path d="M22 29v6" stroke="white"/>
    </>,
    chicken: <>
      <g transform="rotate(42 32 32)"><path d="M28 39v12c-8 0-8 11 0 10q3 0 4-3q3 5 9 2c5-4 1-10-5-9V39" fill="#fff9ec"/>
      <path fill="#e48a33" d="M20 35Q9 30 12 17Q16 3 30 5C38 1 55 11 52 24Q52 31 44 36Q43 47 32 46Q21 46 20 35Z"/>
      <path fill="#ffb84e" stroke="none" d="M16 20Q18 5 32 7Q48 8 47 22Q46 29 39 31Q37 40 30 39Q26 40 23 32Q14 29 16 20"/>
      <path d="M20 19q2-7 10-7" fill="none" stroke="#ffe49f" strokeWidth="4"/>
      <path d="M25 25l2 1m10-6l1-1m-4 14 2-2" stroke="#b75d2e" strokeWidth="3.5"/></g>
    </>,
    pizza: <>
      <path fill="#ffdb64" d="M12 14Q39 3 57 29L39 42v10q-2 7-7 1v-6L9 60Z"/>
      <path d="M10 12Q36-2 59 24Q64 34 54 35Q33 12 12 23Q3 22 10 12Z" fill="#e99a4d"/>
      <path d="M15 15Q33 8 46 19" stroke="#ffd387" strokeWidth="4" fill="none"/>
      <g fill="#ff695b" strokeWidth="2"><circle cx="23" cy="30" r="5"/><circle cx="40" cy="33" r="4.8"/><circle cx="18.5" cy="45" r="3.2"/></g>
      <path d="M28 40l1 1m3-15h1" stroke="#72ab57" strokeWidth="4"/>
    </>,
    burger: <>
      <rect x="7" y="38" width="50" height="19" rx="9" fill="#f8b455"/>
      <rect x="4" y="31" width="56" height="14" rx="7" fill="#a95a38"/>
      <path fill="#ffd347" d="M9 34H55L43 44 31 36 20 40Z"/>
      <path fill="#91ce69" d="M7 23H55C68 33 55 40 48 34C45 32 41 32 40 34Q32 41 25 34C16 28 13 40 6 34Q0 30 7 23Z"/>
      <rect x="7" y="21" width="50" height="8" rx="4" fill="#ff7257"/>
      <path fill="#ffbf5d" d="M6 21C8 0 56 0 58 21Q58 25 53 25H11Q5 25 6 21Z"/>
      <path d="M18 17l2-2m8-3 1 1m8 4 1-1m7-2 1 1" stroke="#fff0c9" strokeWidth="3.8"/>
    </>,
    donut: <>
      <path fill="#eea552" fillRule="evenodd" d="M4 35C4 1 60 1 60 35C60 67 4 67 4 35M23 32a9 8 0 1 0 18 0a9 8 0 1 0-18 0"/>
      <path fill="#ff99ae" fillRule="evenodd" d="M5 28C7 0 56 0 59 27Q61 37 55 37Q50 36 48 41Q45 49 39 45Q32 41 29 47Q22 55 18 44Q16 38 11 39Q2 38 5 28M23 30a9 8 0 1 0 18 0a9 8 0 1 0-18 0"/>
      <path stroke="white" d="M16 22l3-4m12-4h4M49 29v2M19 35l1 1"/>
      <path stroke="#ffed81" d="M13 30l3-1m10-9v-2m18 2 2 2m-9 17 2 1"/>
    </>,
    bbq: <>
      <g transform="rotate(-39 32 32)"><path d="M-4 32H69" strokeWidth="5"/><g strokeWidth="2.6"><rect x="2" y="24" width="9" height="16" rx="3" fill="#a9d974"/><rect x="10" y="20" width="18" height="24" rx="5" fill="#db754c"/><rect x="28" y="24" width="7" height="16" rx="2" fill="#ffd64e"/><rect x="35" y="22" width="8" height="20" rx="3" fill="#86cf70"/><rect x="43" y="20" width="18" height="24" rx="5" fill="#f98b66"/></g>
      <path d="M18 25l-3 7m8-5-5 11m33-13-3 8m8-5-4 10" stroke="#9c472d"/><path d="M14 24h2m31 0h2" stroke="#ffe6b9"/></g>
    </>,
    cake: <>
      <path fill="#ffd995" d="M6 33L43 16Q55 19 58 29V54H6Z"/>
      <path fill="#ff8c94" strokeWidth="2" d="M7 38H57V45H7Z"/>
      <path fill="#fff6e5" d="M5 29L39 13Q55 16 59 26V33Q55 40 50 34T40 35Q34 44 29 35T18 35Q13 41 5 36Z"/>
      <path d="M9 30H53" fill="none" stroke="#e8c4a6" strokeWidth="2.2"/>
      <path d="M29 15Q32 4 43 10Q50 17 39 24Q29 25 29 15Z" fill="#ff6d7d"/>
      <path d="M34 10Q32 1 41 6Q49 3 46 12Z" fill="#74c47c" strokeWidth="2"/>
      <path d="M35 15v1m5 0v1" stroke="#fff4a6" strokeWidth="2.5"/>
    </>,
    ice: <>
      <path d="M16 29H48L35 58Q32 63 29 58Z" fill="#ffc278"/>
      <path d="M21 36L36 53M28 35l12 12M43 37L28 53M34 36l-10 9" stroke="#ce803e" strokeWidth="2"/>
      <path d="M13 24C13 0 49-2 51 23Q60 34 48 35Q46 42 38 37Q34 33 30 37Q21 42 18 35Q6 36 13 24Z" fill="#ffa8b7"/>
      <path d="M20 19C24 10 35 9 39 14" fill="none" stroke="#ffd5d8" strokeWidth="5"/>
      <path d="M21 26l2 2m15-7 3-1m-8 8-1-2" stroke="#fc5c7e" strokeWidth="3.5"/>
      <path d="M17 19l2-1m21 10 2 1m-14-9h1" stroke="#ffef9d"/>
    </>,
}

export const FoodIcon = ({food}:{food:keyof typeof foods}) =>
    <svg aria-hidden="true" viewBox="0 0 64 64" stroke="#55362c" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3">
        {foods[food]}
    </svg>
