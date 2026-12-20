export type Sentence = { spanish: string; examples: string[] }

/** Original practice prompts and illustrative translations, not an exhaustive answer key. */
export const SENTENCES: Sentence[] = [
  { spanish: 'Hoy quiero aprender algo nuevo.', examples: ['Today I want to learn something new.'] },
  { spanish: '¿Dónde está la estación de tren?', examples: ['Where is the train station?'] },
  { spanish: 'Mi hermana trabaja desde casa.', examples: ['My sister works from home.'] },
  { spanish: 'Ayer no tuve tiempo para estudiar.', examples: ["I didn't have time to study yesterday.", 'I did not have time to study yesterday.'] },
  { spanish: '¿Puedes ayudarme con esta tarea?', examples: ['Can you help me with this task?', 'Can you help me with this homework?'] },
  { spanish: 'Me gusta caminar por la mañana.', examples: ['I like to walk in the morning.', 'I like walking in the morning.'] },
  { spanish: 'Si llueve, nos quedaremos en casa.', examples: ['If it rains, we will stay at home.', "If it rains, we'll stay at home."] },
  { spanish: 'Todavía no he terminado el libro.', examples: ["I haven't finished the book yet.", 'I have not finished the book yet.'] },
  { spanish: '¿Cuánto tiempo llevas aprendiendo inglés?', examples: ['How long have you been learning English?'] },
  { spanish: 'Me gustaría reservar una mesa para dos.', examples: ["I'd like to book a table for two.", 'I would like to book a table for two.'] },
  { spanish: 'Aunque estaba cansado, terminó su trabajo.', examples: ['Although he was tired, he finished his work.'] },
  { spanish: 'Necesitamos practicar un poco todos los días.', examples: ['We need to practice a little every day.'] },
]

/** Only identify a match to a listed example; never reject other valid translations. */
export function matchesExample(answer: string, examples: string[]): boolean {
  const normalize = (text: string) => text.normalize('NFKC').toLocaleLowerCase('en').replace(/[’‘]/g, "'").replace(/[.,!?;:]/g, '').replace(/\s+/g, ' ').trim()
  const normalized = normalize(answer)
  return normalized.length > 0 && examples.some(example => normalize(example) === normalized)
}
