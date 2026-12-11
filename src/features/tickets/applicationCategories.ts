/**
 * Categorías del panel de postulaciones por defecto (staff, builder, social/streamer/colabos).
 * A diferencia de las de soporte (categories.ts), estas se pueden abrir o cerrar con
 * `/ticket postulaciones abrir|cerrar` porque no siempre se están buscando.
 * Cada servidor puede reemplazarlas con `/ticket categoria agregar tipo:Postulación`.
 */
import type { TicketCategory } from "./categories.js";

/**
 * Interruptor de las postulaciones. En false (por ahora) no aparece `/ticket postulaciones`, ni la
 * opción "Postulaciones" de las categorías, ni se pueden abrir tickets de ese tipo. El código y los
 * datos guardados siguen ahí: poniéndolo en true vuelve todo como estaba.
 */
export const APPLICATIONS_ENABLED = false;

export const APPLICATION_CATEGORIES: readonly TicketCategory[] = [
  {
    key: "postulacion-staff",
    label: "Staff",
    emoji: "🛡️",
    description: "Postularte para sumarte al staff.",
    staffFrom: "Moderador Jr",
  },
  {
    key: "postulacion-builder",
    label: "Builder",
    emoji: "🧱",
    description: "Postularte como builder.",
    staffFrom: "Helper Jr",
  },
  {
    key: "postulacion-social",
    label: "Social",
    emoji: "🎬",
    description: "Streamer, colabos y contenido del servidor.",
    staffFrom: "Helper Jr",
  },
];
