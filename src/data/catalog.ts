import type { Category, MiniApp } from '../types'

const allCatalog: MiniApp[] = [
  { id: 'media-player', name: 'Reproductor', tagline: 'Música y videos en tu dispositivo', description: 'Organiza y reproduce archivos de audio y video guardados en tu biblioteca local.', icon: 'headphones', category: 'Utilities', access: 'guest', kind: 'react', accent: '#0d9488', tags: ['audio', 'video', 'música', 'reproductor'], version: '1.0.0', sizeLabel: 'Built in' },
  {
    id: 'cartera', name: 'Cartera', tagline: 'Créditos y cobros en orden',
    description: 'Administra clientes, ventas al crédito, préstamos, cuotas, pagos y estados de cuenta en tu dispositivo.',
    icon: 'wallet', category: 'Finance', access: 'guest', kind: 'react',
    accent: '#176e58', tags: ['clientes', 'créditos', 'préstamos', 'cobros', 'finanzas'],
    version: '1.0.0', sizeLabel: 'Built in',
  },
  {
    id: 'speed-reader',
    name: 'Speed Reader',
    tagline: 'Practice reading speed and comprehension',
    description:
      'Guided reading at 60 to 600 words per minute, stress marks, and Kokoro audio. Save text and audio in your browser.',
    icon: 'book-open',
    category: 'Languages',
    access: 'guest',
    kind: 'react',
    accent: '#6366f1',
    tags: ['reading', 'languages', 'wpm', 'kokoro', 'audio', 'fluency'],
    version: '1.0.0',
    sizeLabel: 'Built in',
  },
  {
    id: 'dictation',
    name: 'Dictation',
    tagline: 'Listen, transcribe, and compare',
    description:
      'Listen to a sentence, write it down, and compare it with the original. Includes B1 to C1 levels and British and American voices.',
    icon: 'headphones',
    category: 'Languages',
    access: 'guest',
    kind: 'react',
    accent: '#087e79',
    tags: ['dictation', 'languages', 'listening', 'kokoro', 'transcription'],
    version: '1.0.0',
    sizeLabel: '16 KB',
  },
  {
    id: 'qr',
    name: 'QR',
    tagline: 'Genera y lee códigos QR',
    description:
      'Crea códigos QR de cualquier texto o enlace y léelos con la cámara o desde una imagen. Todo se procesa en tu dispositivo.',
    icon: 'qr-code',
    category: 'Utilities',
    access: 'guest',
    kind: 'react',
    accent: '#0d9488',
    tags: ['qr', 'códigos', 'cámara', 'enlaces', 'utilidades'],
    version: '1.0.0',
    sizeLabel: '290 KB',
  },
  {
    id: 'receipts',
    name: 'Recibos',
    tagline: 'Recibos en PDF con tu logo y color',
    description:
      'Emite recibos para servicios: conceptos, impuesto, método de pago, logo y color de marca. Historial guardado en tu dispositivo.',
    icon: 'receipt',
    category: 'Finance',
    access: 'guest',
    kind: 'react',
    accent: '#b45309',
    tags: ['recibos', 'pdf', 'facturas', 'servicios', 'logo', 'finanzas'],
    version: '1.0.0',
    sizeLabel: '380 KB',
  },
  {
    id: 'liquidation',
    name: 'Liquidación laboral',
    tagline: 'Estima tus prestaciones laborales',
    description:
      'Calcula indemnización por antigüedad, vacaciones, aguinaldo y salario proporcional, con INSS e IR estimados. Para Nicaragua.',
    icon: 'calculator',
    category: 'Finance',
    access: 'guest',
    kind: 'react',
    accent: '#0f766e',
    tags: ['liquidación', 'prestaciones', 'indemnización', 'aguinaldo', 'vacaciones', 'finanzas'],
    version: '1.0.0',
    sizeLabel: '28 KB',
  },
  {
    id: 'debt-level',
    name: 'Nivel de endeudamiento',
    tagline: '¿Cuánto de tu ingreso está comprometido?',
    description:
      'Suma tus cuotas mensuales e ingresos fijos y obtén tu nivel de endeudamiento con semáforo: sano, riesgoso o urgente.',
    icon: 'wallet',
    category: 'Finance',
    access: 'guest',
    kind: 'react',
    accent: '#7c3aed',
    tags: ['deudas', 'endeudamiento', 'ingresos', 'finanzas', 'presupuesto'],
    version: '1.0.0',
    sizeLabel: '18 KB',
  },
  {
    id: 'netpay',
    name: 'Salario neto',
    tagline: 'Del bruto al neto, con INSS e IR',
    description:
      'Calcula tu salario neto mensual en Nicaragua: INSS laboral, IR según la tabla anual, otras deducciones y costo del empleador.',
    icon: 'banknote',
    category: 'Finance',
    access: 'guest',
    kind: 'react',
    accent: '#0ea5a4',
    tags: ['salario', 'neto', 'inss', 'ir', 'nomina', 'finanzas'],
    version: '1.0.0',
    sizeLabel: '18 KB',
  },
  {
    id: 'child-support',
    name: 'Pensión alimenticia',
    tagline: 'Estima la pensión por tus hijos',
    description:
      'Calcula la pensión alimenticia según tu ingreso neto y el número de hijos, con porcentajes ajustables y detalle por hijo.',
    icon: 'scale',
    category: 'Legal',
    access: 'guest',
    kind: 'react',
    accent: '#9333ea',
    tags: ['pensión', 'alimenticia', 'hijos', 'familia', 'legal'],
    version: '1.0.0',
    sizeLabel: '20 KB',
  },
  {
    id: 'assets',
    name: 'Depreciación de activos',
    tagline: 'Control de activos fijos',
    description:
      'Registra activos fijos y calcula su depreciación por línea recta, saldo decreciente o suma de dígitos, con valor en libros y exportación CSV.',
    icon: 'briefcase',
    category: 'Business',
    access: 'guest',
    kind: 'react',
    accent: '#475569',
    tags: ['depreciación', 'activos', 'contabilidad', 'negocios', 'csv'],
    version: '1.0.0',
    sizeLabel: '24 KB',
  },
  {
    id: 'dgi28',
    name: 'Formulario DGI 28',
    tagline: 'Inscripción de contribuyente, paso a paso',
    description:
      'Llena los 87 campos del formulario de inscripción de contribuyente (persona natural) y descarga un PDF ordenado para revisión y firma. Incluye el formulario oficial en blanco.',
    icon: 'file-text',
    category: 'Legal',
    access: 'guest',
    kind: 'react',
    accent: '#1d4ed8',
    tags: ['dgi', 'ruc', 'inscripción', 'contribuyente', 'formulario', 'legal'],
    version: '0.9.0',
    sizeLabel: '540 KB',
  },
]

export const catalog = allCatalog.filter((app) => ['speed-reader', 'dictation'].includes(app.id))

export const appById = (id: string) => catalog.find((a) => a.id === id)

/** Resolve saved app IDs without changing the stored library. */
export const installedApps = (ids: string[]): MiniApp[] =>
  ids.map(appById).filter((app): app is MiniApp => app !== undefined)

/** Categorías realmente presentes en el catálogo, en orden de aparición. */
export const activeCategories = (): Category[] => [
  ...new Set(catalog.map((a) => a.category)),
]
