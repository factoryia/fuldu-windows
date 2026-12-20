// Notas de voz. WhatsApp solo las pinta como tal si son Opus dentro de Ogg, y el navegador
// graba el Opus dentro de WebM: se cambia la caja sin volver a codificar (NotaDeVoz.swift).

const TABLA = Array.from({ length: 256 }, (_, i) => { let r = i << 24; for (let n = 0; n < 8; n++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1; return r >>> 0; });
const le = (n: number, bytes: number) => Array.from({ length: bytes }, (_, i) => Math.floor(n / 256 ** i) & 255);
const texto = (t: string) => [...new TextEncoder().encode(t)];

function pagina(paquetes: Uint8Array[], posicion: number, numero: number, tipo: number) {
  const tramos = paquetes.flatMap((p) => [...Array(Math.floor(p.length / 255)).fill(255), p.length % 255]);
  const datos = Uint8Array.from([...texto("OggS"), 0, tipo, ...le(posicion, 8), ...le(0x46554c44, 4), ...le(numero, 4), 0, 0, 0, 0, tramos.length, ...tramos, ...paquetes.flatMap((p) => [...p])]);
  let crc = 0;
  for (const b of datos) crc = ((crc << 8) ^ TABLA[((crc >>> 24) ^ b) & 255]) >>> 0;
  datos.set(le(crc, 4), 22);
  return datos;
}

/** Cuanto dura un paquete Opus, en muestras a 48 kHz. */
function muestras(p: Uint8Array) {
  const c = p[0] >> 3;
  const una = c < 12 ? [480, 960, 1920, 2880][c % 4] : c < 16 ? [480, 960][c % 2] : [120, 240, 480, 960][c % 4];
  return una * ([1, 2, 2][p[0] & 3] ?? (p[1] & 63));
}

/** Saca la cabecera y los paquetes de un WebM con una sola pista de audio. */
function deWebm(d: Uint8Array) {
  let i = 0, cabeza: Uint8Array | undefined;
  const paquetes: Uint8Array[] = [];
  const numero = (conMarca: boolean) => {
    const primero = d[i];
    let largo = 1;
    while (largo <= 8 && !(primero & (0x80 >> (largo - 1)))) largo++;
    let n = conMarca ? primero : primero & (0xff >> largo), todos = !conMarca && n === 0xff >> largo;
    for (let k = 1; k < largo; k++) { n = n * 256 + d[i + k]; todos &&= d[i + k] === 255; }
    i += largo;
    return todos ? -1 : n;
  };
  while (i < d.length) {
    const id = numero(true), tam = numero(false);
    // Las cajas que contienen otras se recorren por dentro.
    if ([0x18538067, 0x1f43b675, 0xa0, 0x1654ae6b, 0xae].includes(id)) continue;
    if (tam < 0 || i + tam > d.length) break;
    if (id === 0x63a2) cabeza = d.slice(i, i + tam);
    if (id === 0xa3 || id === 0xa1) {
      const fin = i + tam;
      numero(false);
      paquetes.push(d.slice(i + 3, fin));
      i = fin;
    } else i += tam;
  }
  return { cabeza, paquetes };
}

export function aOgg(webm: Uint8Array): Uint8Array<ArrayBuffer> | null {
  const { cabeza, paquetes } = deWebm(webm);
  if (!cabeza || !paquetes.length) return null;
  const marca = texto("fuldu");
  const paginas = [pagina([cabeza], 0, 0, 2), pagina([Uint8Array.from([...texto("OpusTags"), ...le(marca.length, 4), ...marca, ...le(0, 4)])], 0, 1, 0)];
  let posicion = cabeza[10] | (cabeza[11] << 8);
  for (let desde = 0; desde < paquetes.length; desde += 50) {
    const grupo = paquetes.slice(desde, desde + 50);
    posicion += grupo.reduce((a, p) => a + muestras(p), 0);
    paginas.push(pagina(grupo, posicion, paginas.length, desde + 50 >= paquetes.length ? 4 : 0));
  }
  const todo = new Uint8Array(paginas.reduce((a, p) => a + p.length, 0));
  paginas.reduce((en, p) => (todo.set(p, en), en + p.length), 0);
  return todo;
}

/** Empieza a grabar. `terminar` devuelve el archivo listo para enviar. */
export async function grabar(notaDeVoz: boolean, pista?: MediaStream) {
  const microfono = pista ?? await navigator.mediaDevices.getUserMedia({ audio: true });
  const tipo = notaDeVoz ? "audio/webm;codecs=opus" : "audio/mp4";
  const g = new MediaRecorder(microfono, { mimeType: tipo });
  const trozos: Blob[] = [];
  g.ondataavailable = (e) => trozos.push(e.data);
  g.start();
  const parar = () => new Promise<void>((listo) => {
    g.onstop = () => { microfono.getTracks().forEach((t) => t.stop()); listo(); };
    g.stop();
  });
  return {
    async terminar(): Promise<File | null> {
      await parar();
      const nombre = `audio-${Math.floor(Date.now() / 1000)}`;
      if (!notaDeVoz) return new File(trozos, `${nombre}.m4a`, { type: "audio/mp4" });
      const ogg = aOgg(new Uint8Array(await new Blob(trozos).arrayBuffer()));
      return ogg && new File([ogg], `${nombre}.ogg`, { type: "audio/ogg" });
    },
    cancelar: () => void parar(),
  };
}
