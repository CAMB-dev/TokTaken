<script setup lang="ts">
import { useId } from 'vue'

/**
 * Official color SVG brand marks sourced from LobeHub Icons
 * (https://icons.lobehub.com/).
 */
const uid = useId()
const agMaskId = `${uid}-ag-mask`
const agFilter = (index: number) => `${uid}-ag-f${index}`
const codexGradId = `${uid}-codex-grad`

const AVATAR_RING_CLASS =
  'relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-2 ring-(--md-sys-color-surface-container-lowest) transition-transform hover:z-10 hover:-translate-y-0.5'
</script>

<template>
  <div
    class="flex items-center"
    role="list"
    aria-label="已支持的 AI Harness"
  >
    <!-- Antigravity CLI -->
    <span
      role="listitem"
      title="Antigravity CLI"
      aria-label="Antigravity CLI"
      style="background: #EEF4FF"
      :class="AVATAR_RING_CLASS"
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        class="h-[17px] w-[17px]"
      >
        <mask
          :id="agMaskId"
          maskUnits="userSpaceOnUse"
          x="0"
          y="1"
          width="24"
          height="23"
        >
          <path
            d="M21.751 22.607c1.34 1.005 3.35.335 1.508-1.508C17.73 15.74 18.904 1 12.037 1 5.17 1 6.342 15.74.815 21.1c-2.01 2.009.167 2.511 1.507 1.506 5.192-3.517 4.857-9.714 9.715-9.714 4.857 0 4.522 6.197 9.714 9.715z"
            fill="#fff"
          />
        </mask>
        <g :mask="`url(#${agMaskId})`">
          <g :filter="`url(#${agFilter(1)})`">
            <path
              d="M-1.018-3.992c-.408 3.591 2.686 6.89 6.91 7.37 4.225.48 7.98-2.043 8.387-5.633.408-3.59-2.686-6.89-6.91-7.37-4.225-.479-7.98 2.043-8.387 5.633z"
              fill="#FFE432"
            />
          </g>
          <g :filter="`url(#${agFilter(2)})`">
            <path
              d="M15.269 7.747c1.058 4.557 5.691 7.374 10.348 6.293 4.657-1.082 7.575-5.653 6.516-10.21-1.058-4.556-5.691-7.374-10.348-6.292-4.657 1.082-7.575 5.653-6.516 10.21z"
              fill="#FC413D"
            />
          </g>
          <g :filter="`url(#${agFilter(3)})`">
            <path
              d="M-12.443 10.804c1.338 4.703 7.36 7.11 13.453 5.378 6.092-1.733 9.947-6.95 8.61-11.652C8.282-.173 2.26-2.58-3.833-.848-9.925.884-13.78 6.1-12.443 10.804z"
              fill="#00B95C"
            />
          </g>
          <g :filter="`url(#${agFilter(4)})`">
            <path
              d="M-7.608 14.703c3.352 3.424 9.126 3.208 12.896-.483 3.77-3.69 4.108-9.459.756-12.883C2.69-2.087-3.083-1.871-6.853 1.82c-3.77 3.69-4.108 9.458-.755 12.883z"
              fill="#00B95C"
            />
          </g>
          <g :filter="`url(#${agFilter(5)})`">
            <path
              d="M9.932 27.617c1.04 4.482 5.384 7.303 9.7 6.3 4.316-1.002 6.971-5.448 5.93-9.93-1.04-4.483-5.384-7.304-9.7-6.301-4.316 1.002-6.971 5.448-5.93 9.93z"
              fill="#3186FF"
            />
          </g>
          <g :filter="`url(#${agFilter(6)})`">
            <path
              d="M2.572-8.185C.392-3.329 2.778 2.472 7.9 4.771c5.122 2.3 11.042.227 13.222-4.63 2.18-4.855-.205-10.656-5.327-12.955-5.122-2.3-11.042-.227-13.222 4.63z"
              fill="#FBBC04"
            />
          </g>
          <g :filter="`url(#${agFilter(7)})`">
            <path
              d="M-3.267 38.686c-5.277-2.072 3.742-19.117 5.984-24.83 2.243-5.712 8.34-8.664 13.616-6.592 5.278 2.071 11.533 13.482 9.29 19.195-2.242 5.713-23.613 14.298-28.89 12.227z"
              fill="#3186FF"
            />
          </g>
          <g :filter="`url(#${agFilter(8)})`">
            <path
              d="M28.71 17.471c-1.413 1.649-5.1.808-8.236-1.878-3.135-2.687-4.531-6.201-3.118-7.85 1.412-1.649 5.1-.808 8.235 1.878s4.532 6.2 3.119 7.85z"
              fill="#749BFF"
            />
          </g>
          <g :filter="`url(#${agFilter(9)})`">
            <path
              d="M18.163 9.077c5.81 3.93 12.502 4.19 14.946.577 2.443-3.612-.287-9.727-6.098-13.658-5.81-3.931-12.502-4.19-14.946-.577-2.443 3.612.287 9.727 6.098 13.658z"
              fill="#FC413D"
            />
          </g>
          <g :filter="`url(#${agFilter(10)})`">
            <path
              d="M-.915 2.684c-1.44 3.473-.97 6.967 1.05 7.804 2.02.837 4.824-1.3 6.264-4.772 1.44-3.473.97-6.967-1.05-7.804-2.02-.837-4.824 1.3-6.264 4.772z"
              fill="#FFEE48"
            />
          </g>
        </g>
        <defs>
          <filter :id="agFilter(1)" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" x="-3.288" y="-11.917" width="19.838" height="17.587">
            <feGaussianBlur stdDeviation="1.117" />
          </filter>
          <filter :id="agFilter(2)" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" x="4.251" y="-13.493" width="38.9" height="38.565">
            <feGaussianBlur stdDeviation="5.4" />
          </filter>
          <filter :id="agFilter(3)" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" x="-21.889" y="-10.592" width="40.955" height="36.517">
            <feGaussianBlur stdDeviation="4.591" />
          </filter>
          <filter :id="agFilter(4)" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" x="-19.099" y="-10.278" width="36.632" height="36.595">
            <feGaussianBlur stdDeviation="4.591" />
          </filter>
          <filter :id="agFilter(5)" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" x=".981" y="8.758" width="33.533" height="34.087">
            <feGaussianBlur stdDeviation="4.363" />
          </filter>
          <filter :id="agFilter(6)" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" x="-6.143" y="-21.659" width="35.978" height="35.276">
            <feGaussianBlur stdDeviation="3.954" />
          </filter>
          <filter :id="agFilter(7)" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" x="-11.96" y="-.46" width="45.114" height="46.523">
            <feGaussianBlur stdDeviation="3.531" />
          </filter>
          <filter :id="agFilter(8)" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" x="10.485" y=".58" width="25.094" height="24.054">
            <feGaussianBlur stdDeviation="3.159" />
          </filter>
          <filter :id="agFilter(9)" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" x="5.833" y="-12.467" width="33.508" height="30.007">
            <feGaussianBlur stdDeviation="2.669" />
          </filter>
          <filter :id="agFilter(10)" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" x="-8.355" y="-8.876" width="22.194" height="26.151">
            <feGaussianBlur stdDeviation="3.303" />
          </filter>
        </defs>
      </svg>
    </span>

    <!-- Claude Code (Claude starburst color mark) -->
    <span
      role="listitem"
      title="Claude Code"
      aria-label="Claude Code"
      style="background: #FDF1EB"
      :class="[AVATAR_RING_CLASS, '-ml-2']"
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        class="h-[17px] w-[17px]"
      >
        <path
          d="M4.709 15.955l4.72-2.647.08-.23-.08-.128H9.2l-.79-.048-2.698-.073-2.339-.097-2.266-.122-.571-.121L0 11.784l.055-.352.48-.321.686.06 1.52.103 2.278.158 1.652.097 2.449.255h.389l.055-.157-.134-.098-.103-.097-2.358-1.596-2.552-1.688-1.336-.972-.724-.491-.364-.462-.158-1.008.656-.722.881.06.225.061.893.686 1.908 1.476 2.491 1.833.365.304.145-.103.019-.073-.164-.274-1.355-2.446-1.446-2.49-.644-1.032-.17-.619a2.97 2.97 0 01-.104-.729L6.283.134 6.696 0l.996.134.42.364.62 1.414 1.002 2.229 1.555 3.03.456.898.243.832.091.255h.158V9.01l.128-1.706.237-2.095.23-2.695.08-.76.376-.91.747-.492.584.28.48.685-.067.444-.286 1.851-.559 2.903-.364 1.942h.212l.243-.242.985-1.306 1.652-2.064.73-.82.85-.904.547-.431h1.033l.76 1.129-.34 1.166-1.064 1.347-.881 1.142-1.264 1.7-.79 1.36.073.11.188-.02 2.856-.606 1.543-.28 1.841-.315.833.388.091.395-.328.807-1.969.486-2.309.462-3.439.813-.042.03.049.061 1.549.146.662.036h1.622l3.02.225.79.522.474.638-.079.485-1.215.62-1.64-.389-3.829-.91-1.312-.329h-.182v.11l1.093 1.068 2.006 1.81 2.509 2.33.127.578-.322.455-.34-.049-2.205-1.657-.851-.747-1.926-1.62h-.128v.17l.444.649 2.345 3.521.122 1.08-.17.353-.608.213-.668-.122-1.374-1.925-1.415-2.167-1.143-1.943-.14.08-.674 7.254-.316.37-.729.28-.607-.461-.322-.747.322-1.476.389-1.924.315-1.53.286-1.9.17-.632-.012-.042-.14.018-1.434 1.967-2.18 2.945-1.726 1.845-.414.164-.717-.37.067-.662.401-.589 2.388-3.036 1.44-1.882.93-1.086-.006-.158h-.055L4.132 18.56l-1.13.146-.487-.456.061-.746.231-.243 1.908-1.312-.006.006z"
          fill="#D97757"
          fill-rule="nonzero"
        />
      </svg>
    </span>

    <!-- Codex -->
    <span
      role="listitem"
      title="Codex"
      aria-label="Codex"
      style="background: #EEF0FF"
      :class="[AVATAR_RING_CLASS, '-ml-2']"
    >
      <svg
        viewBox="2.5 2.5 19 19"
        aria-hidden="true"
        class="h-[18px] w-[18px]"
      >
        <path
          d="M9.064 3.344a4.578 4.578 0 012.285-.312c1 .115 1.891.54 2.673 1.275.01.01.024.017.037.021a.09.09 0 00.043 0 4.55 4.55 0 013.046.275l.047.022.116.057a4.581 4.581 0 012.188 2.399c.209.51.313 1.041.315 1.595a4.24 4.24 0 01-.134 1.223.123.123 0 00.03.115c.594.607.988 1.33 1.183 2.17.289 1.425-.007 2.71-.887 3.854l-.136.166a4.548 4.548 0 01-2.201 1.388.123.123 0 00-.081.076c-.191.551-.383 1.023-.74 1.494-.9 1.187-2.222 1.846-3.711 1.838-1.187-.006-2.239-.44-3.157-1.302a.107.107 0 00-.105-.024c-.388.125-.78.143-1.204.138a4.441 4.441 0 01-1.945-.466 4.544 4.544 0 01-1.61-1.335c-.152-.202-.303-.392-.414-.617a5.81 5.81 0 01-.37-.961 4.582 4.582 0 01-.014-2.298.124.124 0 00.006-.056.085.085 0 00-.027-.048 4.467 4.467 0 01-1.034-1.651 3.896 3.896 0 01-.251-1.192 5.189 5.189 0 01.141-1.6c.337-1.112.982-1.985 1.933-2.618.212-.141.413-.251.601-.33.215-.089.43-.164.646-.227a.098.098 0 00.065-.066 4.51 4.51 0 01.829-1.615 4.535 4.535 0 011.837-1.388zm3.482 10.565a.637.637 0 000 1.272h3.636a.637.637 0 100-1.272h-3.636zM8.462 9.23a.637.637 0 00-1.106.631l1.272 2.224-1.266 2.136a.636.636 0 101.095.649l1.454-2.455a.636.636 0 00.005-.64L8.462 9.23z"
          :fill="`url(#${codexGradId})`"
        />
        <defs>
          <linearGradient
            :id="codexGradId"
            gradientUnits="userSpaceOnUse"
            x1="12"
            x2="12"
            y1="3"
            y2="21"
          >
            <stop stop-color="#B1A7FF" />
            <stop offset=".5" stop-color="#7A9DFF" />
            <stop offset="1" stop-color="#3941FF" />
          </linearGradient>
        </defs>
      </svg>
    </span>

    <!-- OpenCode -->
    <span
      role="listitem"
      title="OpenCode"
      aria-label="OpenCode"
      style="background: #F1F3F5"
      :class="[AVATAR_RING_CLASS, '-ml-2']"
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        class="h-[16px] w-[16px]"
      >
        <path
          d="M16 6H8v12h8V6zm4 16H4V2h16v20z"
          fill="#18181B"
        />
      </svg>
    </span>

    <!-- Pi -->
    <span
      role="listitem"
      title="Pi"
      aria-label="Pi"
      style="background: #F4F1EC"
      :class="[AVATAR_RING_CLASS, '-ml-2']"
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        class="h-[15px] w-[15px]"
      >
        <path
          d="M1 1h16.5v11H12v5.5H6.5V23H1V1zm5.5 5.5V12H12V6.5H6.5z"
          fill="#18181B"
          fill-rule="evenodd"
          clip-rule="evenodd"
        />
        <path d="M17.5 12H23v11h-5.5V12z" fill="#18181B" />
      </svg>
    </span>

    <!-- More harnesses -->
    <span
      role="listitem"
      title="持续接入更多 Harness"
      aria-label="持续接入更多 Harness"
      class="relative -ml-2 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-(--md-sys-color-surface-container-high) text-muted-foreground ring-2 ring-(--md-sys-color-surface-container-lowest)"
    >
      <GoogleIcon name="more_horiz" :size="16" />
    </span>
  </div>
</template>
