/** Fecha de hoy como aaaa-mm-dd en la zona del navegador. */
export function hoyISO(): string {
  const hoy = new Date()
  const mes = String(hoy.getMonth() + 1).padStart(2, '0')
  const dia = String(hoy.getDate()).padStart(2, '0')
  return `${hoy.getFullYear()}-${mes}-${dia}`
}

/**
 * Años cumplidos a hoy. Sirve para mostrar u ocultar la sección del tutor mientras se escribe;
 * la regla definitiva (menor de 18) la aplica el servidor.
 */
export function aniosCumplidos(nacimiento: string, hoy: string = hoyISO()): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nacimiento) || nacimiento > hoy) return null
  const [a, m, d] = nacimiento.split('-').map(Number)
  const [ah, mh, dh] = hoy.split('-').map(Number)
  return ah - a - (mh < m || (mh === m && dh < d) ? 1 : 0)
}

export const esMenorDeEdad = (nacimiento: string) => (aniosCumplidos(nacimiento) ?? 99) < 18

/** «34 años»; hasta los 4 años también los meses, que importan para el crecimiento. */
export function textoEdad(edad: { anios: number; meses: number }): string {
  const anios = `${edad.anios} ${edad.anios === 1 ? 'año' : 'años'}`
  if (edad.anios >= 5 || edad.meses === 0) return anios
  return `${anios} ${edad.meses} ${edad.meses === 1 ? 'mes' : 'meses'}`
}

export function iniciales(nombres: string, apellidos: string): string {
  return `${nombres.trim()[0] ?? ''}${apellidos.trim()[0] ?? ''}`.toUpperCase()
}
