/* Ícones de traço, decorativos (aria-hidden): o texto ao lado diz o que significam. */

type P = { tamanho?: number };

const base = (tamanho: number) => ({
  width: tamanho,
  height: tamanho,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
});

export const IconeCheck = ({ tamanho = 20 }: P) => (
  <svg {...base(tamanho)} strokeWidth={2.6}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

export const IconeSubir = ({ tamanho = 14 }: P) => (
  <svg {...base(tamanho)} strokeWidth={2.6}>
    <path d="M12 19V5M6 11l6-6 6 6" />
  </svg>
);

export const IconeDescer = ({ tamanho = 14 }: P) => (
  <svg {...base(tamanho)} strokeWidth={2.6}>
    <path d="M12 5v14M6 13l6 6 6-6" />
  </svg>
);

export const IconeInfo = ({ tamanho = 16 }: P) => (
  <svg {...base(tamanho)} strokeWidth={2}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8h.01" />
  </svg>
);

export const IconeVoltar = ({ tamanho = 22 }: P) => (
  <svg {...base(tamanho)} strokeWidth={2.2}>
    <path d="M15 5l-7 7 7 7" />
  </svg>
);

export const IconeAvancar = ({ tamanho = 20 }: P) => (
  <svg {...base(tamanho)} strokeWidth={2.2}>
    <path d="M9 5l7 7-7 7" />
  </svg>
);

export const IconeMais = ({ tamanho = 24 }: P) => (
  <svg {...base(tamanho)} strokeWidth={2.4}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const IconeMenos = ({ tamanho = 24 }: P) => (
  <svg {...base(tamanho)} strokeWidth={2.4}>
    <path d="M5 12h14" />
  </svg>
);
