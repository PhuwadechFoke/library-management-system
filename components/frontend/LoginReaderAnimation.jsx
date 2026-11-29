export default function LoginReaderAnimation() {
  return (
    <svg
      className="login-reader-scene"
      viewBox="0 0 520 580"
      role="img"
      aria-labelledby="login-reader-title"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
    >
      <title id="login-reader-title">A student standing and reading a book</title>
      <defs>
        <linearGradient id="reader-arch" x1="109" y1="97" x2="412" y2="481" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFF4DF" />
          <stop offset="1" stopColor="#E8BE8A" />
        </linearGradient>
        <linearGradient id="reader-window" x1="181" y1="126" x2="340" y2="292" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFDF5" />
          <stop offset="1" stopColor="#D7E8DE" />
        </linearGradient>
        <linearGradient id="reader-coat" x1="207" y1="220" x2="345" y2="402" gradientUnits="userSpaceOnUse">
          <stop stopColor="#B53642" />
          <stop offset="1" stopColor="#70212F" />
        </linearGradient>
        <linearGradient id="reader-pages" x1="197" y1="311" x2="359" y2="379" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFF8E9" />
          <stop offset="1" stopColor="#E9D1A8" />
        </linearGradient>
        <linearGradient id="reader-shelf" x1="84" y1="189" x2="147" y2="433" gradientUnits="userSpaceOnUse">
          <stop stopColor="#89503C" />
          <stop offset="1" stopColor="#58362F" />
        </linearGradient>
        <filter id="reader-shadow" x="81" y="426" width="374" height="90" colorInterpolationFilters="sRGB" filterUnits="userSpaceOnUse">
          <feGaussianBlur stdDeviation="13" />
        </filter>
      </defs>

      <circle cx="260" cy="279" r="220" fill="#F5D7A7" fillOpacity=".12" />
      <circle cx="260" cy="279" r="198" stroke="#FFE9C7" strokeOpacity=".22" strokeWidth="1.5" />
      <path d="M91 454V217C91 122 166 45 259 45s168 77 168 172v237H91Z" fill="url(#reader-arch)" />
      <path d="M119 428V218c0-79 62-143 140-143s140 64 140 143v210H119Z" fill="#F7E5CB" />
      <path d="M145 277v-59c0-64 51-116 114-116s114 52 114 116v59H145Z" fill="url(#reader-window)" />
      <path d="M259 110v167M153 190h212" stroke="#B7CBB8" strokeWidth="6" strokeLinecap="round" />
      <path d="M151 219c34-25 69-37 108-37s74 12 108 37" stroke="#D3E0D3" strokeWidth="3" />
      <path d="M176 136c20-17 43-27 68-30M281 106c30 4 54 16 73 37" stroke="white" strokeOpacity=".75" strokeWidth="5" strokeLinecap="round" />

      <g className="login-reader-shelf">
        <path d="M96 191h58v234H96z" fill="url(#reader-shelf)" />
        <path d="M89 239h72v9H89zM89 301h72v9H89zM89 363h72v9H89zM89 423h72v9H89z" fill="#4F322D" />
        <path d="M104 202h12v34h-12zM121 197h13v39h-13zM138 207h10v29h-10zM104 259h15v37h-15zM123 255h11v41h-11zM139 263h9v33h-9zM103 321h13v38h-13zM120 317h12v42h-12zM137 326h12v33h-12zM103 381h12v37h-12zM119 378h14v40h-14zM138 386h11v32h-11z" fill="#E9BE72" />
        <path d="M107 202h4v34h-4zM125 197h4v39h-4zM141 207h4v29h-4zM107 259h5v37h-5zM126 255h4v41h-4zM140 263h4v33h-4zM107 321h4v38h-4zM124 317h4v42h-4zM141 326h4v33h-4zM107 381h4v37h-4zM124 378h4v40h-4zM141 386h4v32h-4z" fill="#B56B45" />
      </g>

      <path d="M413 401c0-34 7-57 23-70 2 25-2 49-12 71l-11-1ZM404 406c-16-19-22-39-17-58 14 16 23 35 27 56l-10 2ZM433 407c10-21 25-32 46-33-6 18-19 31-37 38l-9-5Z" fill="#6E8A60" />
      <path d="M393 404h56l-5 49h-46l-5-49Z" fill="#9D3A3D" />
      <path d="M391 402h60v9h-60z" fill="#D0845B" />
      <ellipse cx="263" cy="465" rx="151" ry="25" fill="#3E2026" fillOpacity=".28" filter="url(#reader-shadow)" />
      <path d="M125 465h270" stroke="#FBE7C7" strokeOpacity=".62" strokeWidth="3" strokeLinecap="round" />

      <g className="login-reader-person">
        <g className="login-reader-legs">
          <path d="M225 370c-4 40-3 72 3 103h37l10-103h-50Z" fill="#45383B" />
          <path d="M274 369c3 43 23 77 48 105h39c-9-35-20-72-38-108l-49 3Z" fill="#574247" />
          <path d="M229 463h38l-2 16h-48c-4 0-6-4-3-7l15-9ZM323 465h38l13 12c3 3 1 7-3 7h-52l4-19Z" fill="#352A2D" />
          <path d="M221 470h39M325 472h39" stroke="#E8C597" strokeOpacity=".7" strokeWidth="3" strokeLinecap="round" />
        </g>

        <path d="M246 193h48v43h-48z" fill="#B87551" />
        <g className="login-reader-head">
          <path d="M230 151c2-34 21-55 49-55 30 0 48 23 46 58-2 39-21 63-50 61-28-2-47-27-45-64Z" fill="#C3835A" />
          <path d="M229 157c-7-40 12-73 47-78 35-5 58 22 54 57-15-6-28-22-34-40-10 21-31 34-65 38l-2 23Z" fill="#30292B" />
          <path d="M239 117c13-23 32-32 54-28 15 3 26 12 32 27-16-6-28-18-34-32-10 19-28 31-52 36v-3Z" fill="#463033" />
          <path d="M243 161c7 2 13 1 19-2M294 159c6-2 11-2 16 0" stroke="#59392F" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M276 168c-2 7-4 12-8 16 5 3 10 3 15 0" stroke="#8F5140" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M264 187c8 5 17 5 25 0" stroke="#8A443A" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="224" cy="169" r="8" fill="#C3835A" />
          <circle cx="333" cy="167" r="7" fill="#B87551" />
          <path d="M220 166c-3 21 4 43 17 55-4-18-3-37 5-54l-22-1Z" fill="#30292B" />
        </g>

        <path d="M218 226c16-16 34-22 51-20 18 2 34 8 52 23l24 142c-44 20-91 22-143 4l16-149Z" fill="url(#reader-coat)" />
        <path d="m267 207 16 1 16 17-22 30-22-31 12-17Z" fill="#F2D5AB" />
        <path d="m257 255 20 12 21-13 9 102c-20 9-41 10-63 2l13-103Z" fill="#812633" />
        <path d="M277 269v84" stroke="#D9A675" strokeOpacity=".65" strokeWidth="2" />
        <path d="M233 239c-15 17-25 35-29 56l39 26 16-21-26-21 16-25-16-15Z" fill="#9D2D3B" />
        <path d="M316 238c17 12 28 29 34 50l-34 33-20-19 20-26-17-20 17-18Z" fill="#8A2634" />
        <path d="M209 291c7 1 14 4 20 9l18 13-9 14-29-12c-8-4-10-15 0-24Z" fill="#C3835A" />
        <path d="M350 284c-7 3-13 7-18 13l-15 15 11 13 26-18c7-5 7-16-4-23Z" fill="#B87551" />

        <g className="login-reader-book">
          <path d="M197 309c29-16 55-18 80-7v73c-26-12-52-11-80 5v-71Z" fill="url(#reader-pages)" stroke="#C39463" strokeWidth="2" strokeLinejoin="round" />
          <path d="M277 302c25-11 52-8 80 7v71c-29-16-55-17-80-5v-73Z" fill="url(#reader-pages)" stroke="#C39463" strokeWidth="2" strokeLinejoin="round" />
          <g className="login-reader-page">
            <path d="M282 306c22-8 46-3 68 8v62c-25-12-46-13-68-5v-65Z" fill="#FFF8E9" />
            <path d="M291 322c15-4 30-2 45 5M291 334c15-4 30-2 45 5M291 346c15-4 30-2 45 5" stroke="#C9A97B" strokeWidth="2" strokeLinecap="round" />
          </g>
          <path d="M211 326c17-8 34-10 51-6M211 339c17-8 34-10 51-6M211 352c17-8 34-10 51-6" stroke="#C9A97B" strokeWidth="2" strokeLinecap="round" />
          <path d="M277 302v73" stroke="#A9724A" strokeWidth="3" />
          <path d="M275 301h4v76h-4z" fill="#9D3A3D" />
        </g>
        <path d="M211 318c-5 2-9 7-9 12l18 14 12-10-21-16ZM343 312c5 1 10 5 11 10l-15 17-13-8 17-19Z" fill="#C3835A" />
        <path d="M207 327c4 5 8 8 13 10M344 322c-4 5-7 8-12 11" stroke="#9D5D43" strokeWidth="2" strokeLinecap="round" />
      </g>

      <g className="login-reader-sparkle login-reader-sparkle-one" fill="#FFE5A8">
        <path d="m377 156 5 14 14 5-14 5-5 14-5-14-14-5 14-5 5-14Z" />
      </g>
      <g className="login-reader-sparkle login-reader-sparkle-two" fill="#FFE5A8">
        <path d="m164 284 4 11 11 4-11 4-4 11-4-11-11-4 11-4 4-11Z" />
      </g>
      <circle className="login-reader-sparkle login-reader-sparkle-three" cx="376" cy="235" r="4" fill="#FFF1D1" />
      <path d="M372 414h14M379 407v14" stroke="#FFE8BE" strokeOpacity=".65" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
