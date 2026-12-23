import type { MotivoConsulta, Oferta, Producto } from "./types";

/**
 * Transporte compacto del catálogo para la página `/catalogo` (Fase 2, 23/12/2026).
 *
 * Antes la página enviaba `Producto[]` completo como prop de un componente de
 * cliente: unas 1.014 filas con 17 llaves de texto repetidas por objeto y URLs
 * de foto completas. Solo ese arreglo en el payload RSC pesaba ~800 KB (83 %
 * del HTML inicial). Además, dentro de cada fila, `descripcion` y `etiquetas`
 * suman ~320 KB de texto con palabras y separadores repetidísimos.
 *
 * Qué hace este módulo (TODO es 100 % reversible, SIN pérdida):
 *   1. Cada producto viaja como tupla posicional corta (sin llaves repetidas).
 *   2. Foto como nombre de archivo relativo a `baseImg` (o URL completa si es
 *      de otro origen o ruta local).
 *   3. `marca` y `mascota` como índice a un diccionario pequeño.
 *   4. Booleanos y `solo_consulta` empaquetados en un entero `flags`.
 *   5. `descripcion` y `etiquetas` se codifican con sus propios diccionarios de
 *      fragmentos (palabra + espacios, o bloques de espacios): cada fragmento se
 *      representa con un código fijo de 2 caracteres en alfabeto de 64 símbolos,
 *      pegado uno tras otro SIN comas ni comillas. Al decodificar se reemplaza
 *      cada código por el fragmento exacto: el string resultante es idéntico
 *      carácter por carácter al original (incluye dobles espacios y saltos).
 *   6. `null` finales de la tupla recortados.
 *
 * Se reconstruye UNA sola vez por montaje con `useMemo` en `CatalogoCliente`;
 * filtros, buscador (incluidas las uniones de palabras vecinas), orden, tallas
 * agrupadas, tarjetas y botón «Agregar» reciben exactamente los mismos objetos.
 */

export type FilaCompacta = Array<string | number | null | Oferta>;

export interface CatalogoCompacto {
  v: 3;
  baseImg: string;
  marcas: string[];
  mascotas: string[];
  dicDesc: string[];
  anchoDesc: number;
  dicEtq: string[];
  anchoEtq: number;
  /** Cadenas compactas de texto únicas (descripciones y etiquetas se repiten mucho entre productos). */
  poolTextos: string[];
  filas: FilaCompacta[];
}

const ALFABETO = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_";
const TABLA_VALOR = new Int16Array(128);
for (let i = 0; i < ALFABETO.length; i++) TABLA_VALOR[ALFABETO.charCodeAt(i)] = i;

const C_SKU = 0;
const C_NOMBRE = 1;
const C_CAT = 2;
const C_PRES = 3;
const C_DESC = 4;
const C_MARCA = 5;
const C_MASCOTA = 6;
const C_IMG = 7;
const C_PRECIO = 8;
const C_DISP = 9;
const C_ETQ = 10;
const C_FLAGS = 11;
const C_PANTES = 12;
const C_OFERTA = 13;
const C_ORDENHOME = 14;
const C_PESOV = 15;
const C_PESOU = 16;
const MIN_COLS = 10; // hasta disponible (índice 9) siempre viaja

function anchoPara(n: number): number {
  let a = 1;
  let cap = 64;
  while (cap < n && a < 3) {
    cap *= 64;
    a++;
  }
  return a;
}

function codigoB64(n: number, ancho: number): string {
  let out = "";
  for (let k = 0; k < ancho; k++) {
    out = ALFABETO[n & 63] + out;
    n = Math.floor(n / 64);
  }
  return out;
}

function codificarColumna(textos: string[]): { dic: string[]; ancho: number; codificados: string[] } {
  const dic: string[] = [];
  const mapa = new Map<string, number>();
  const filasIds: number[][] = [];
  for (const t of textos) {
    const partes = t ? (t.match(/\s+|\S+\s*/g) ?? []) : [];
    const ids: number[] = [];
    for (const p of partes) {
      let i = mapa.get(p);
      if (i === undefined) {
        i = dic.length;
        dic.push(p);
        mapa.set(p, i);
      }
      ids.push(i);
    }
    filasIds.push(ids);
  }
  const ancho = anchoPara(dic.length + 1);
  const codificados = filasIds.map((ids) => ids.map((n) => codigoB64(n, ancho)).join(""));
  return { dic, ancho, codificados };
}

function decodificarTexto(s: string, dic: string[], ancho: number): string {
  if (!s) return "";
  let out = "";
  for (let i = 0; i < s.length; i += ancho) {
    let n = 0;
    for (let k = 0; k < ancho; k++) n = n * 64 + (TABLA_VALOR[s.charCodeAt(i + k)] ?? 0);
    out += dic[n] ?? "";
  }
  return out;
}

function prefijoComunDirectorio(imagenes: string[]): string {
  const validas = imagenes.filter((s) => typeof s === "string" && s.includes("/"));
  if (validas.length === 0) return "";
  let pref = validas[0];
  for (let i = 1; i < validas.length && pref; i++) {
    const s = validas[i];
    let j = 0;
    while (j < pref.length && j < s.length && pref[j] === s[j]) j++;
    pref = pref.slice(0, j);
  }
  const corte = pref.lastIndexOf("/");
  return corte >= 0 ? pref.slice(0, corte + 1) : "";
}

function indexarDiccionario(dic: string[], mapa: Map<string, number>, valor: string): number {
  const existente = mapa.get(valor);
  if (existente !== undefined) return existente;
  const idx = dic.length;
  dic.push(valor);
  mapa.set(valor, idx);
  return idx;
}

export function compactarCatalogo(productos: Producto[]): CatalogoCompacto {
  const baseImg = prefijoComunDirectorio(productos.map((p) => p.imagen || ""));
  const marcas: string[] = [];
  const mascotas: string[] = [];
  const mapaMarcas = new Map<string, number>();
  const mapaMascotas = new Map<string, number>();

  const descs = codificarColumna(productos.map((p) => p.descripcion ?? ""));
  const etqs = codificarColumna(productos.map((p) => (typeof p.etiquetas === "string" ? p.etiquetas : "")));

  // Pool de cadenas compactas únicas: muchos productos comparten etiquetas exactas.
  const poolTextos: string[] = [];
  const mapaPool = new Map<string, number>();
  const indicePool = (s: string): number => {
    let i = mapaPool.get(s);
    if (i === undefined) { i = poolTextos.length; poolTextos.push(s); mapaPool.set(s, i); }
    return i;
  };

  const filas = productos.map((p, idx) => {
    const marcaIdx = p.marca !== undefined ? indexarDiccionario(marcas, mapaMarcas, p.marca) : -1;
    const mascotaIdx = indexarDiccionario(mascotas, mapaMascotas, p.mascota ?? "");
    const img = p.imagen || "";
    const imgRel = img && baseImg && img.startsWith(baseImg) ? img.slice(baseImg.length) : img;
    // Casi todas las fotos se llaman "<sku>.ext": guardar solo la extensión evita repetir el SKU.
    const imgCod = p.sku && imgRel.startsWith(p.sku) ? "~" + imgRel.slice(p.sku.length) : imgRel;

    let flags = 0;
    if (p.destacado_home === true) flags |= 1;
    else if (p.destacado_home === false) flags |= 8;
    if (p.solo_consulta === "salud") flags |= 2;
    else if (p.solo_consulta === "talla") flags |= 4;

    const fila: FilaCompacta = [
      p.sku,
      p.nombre,
      p.categoria_id,
      p.presentacion ?? "",
      indicePool(descs.codificados[idx]),
      marcaIdx,
      mascotaIdx,
      imgCod,
      p.precio_venta,
      p.disponible ? 1 : 0,
      typeof p.etiquetas === "string" ? indicePool(etqs.codificados[idx]) : null,
      flags,
      p.precio_antes ?? null,
      p.oferta ?? null,
      p.orden_home ?? null,
      p.peso_valor ?? null,
      p.peso_unidad ?? "",
    ];
    while (fila.length > MIN_COLS && (fila[fila.length - 1] === null || fila[fila.length - 1] === 0)) {
      fila.pop();
    }
    return fila;
  });

  return {
    v: 3,
    baseImg,
    marcas,
    mascotas,
    dicDesc: descs.dic,
    anchoDesc: descs.ancho,
    dicEtq: etqs.dic,
    anchoEtq: etqs.ancho,
    poolTextos,
    filas,
  };
}

function texto(f: FilaCompacta, i: number, defecto = ""): string {
  const v = f[i];
  return typeof v === "string" ? v : defecto;
}

export function expandirCatalogo(data: CatalogoCompacto): Producto[] {
  const { baseImg, marcas, mascotas, dicDesc, anchoDesc, dicEtq, anchoEtq, poolTextos, filas } = data;
  return filas.map((f) => {
    const sku = texto(f, C_SKU);
    const imgRaw = texto(f, C_IMG);
    const imgCod = imgRaw.startsWith("~") ? sku + imgRaw.slice(1) : imgRaw;
    const imagen =
      imgCod && baseImg && !imgCod.startsWith("http") && !imgCod.startsWith("/")
        ? baseImg + imgCod
        : imgCod;

    const flags = typeof f[C_FLAGS] === "number" ? (f[C_FLAGS] as number) : 0;
    const soloConsulta: MotivoConsulta | undefined =
      flags & 4 ? "talla" : flags & 2 ? "salud" : undefined;

    const marcaIdx = typeof f[C_MARCA] === "number" ? (f[C_MARCA] as number) : -1;
    const resultado: Producto = {
      sku,
      nombre: texto(f, C_NOMBRE),
      categoria_id: (f[C_CAT] as number | null) ?? null,
      presentacion: texto(f, C_PRES),
      descripcion: decodificarTexto(poolTextos[Number(f[C_DESC])] ?? "", dicDesc, anchoDesc),
      mascota: mascotas[Number(f[C_MASCOTA])] ?? "",
      imagen,
      precio_venta: Number(f[C_PRECIO] ?? 0),
      disponible: Number(f[C_DISP]) === 1,
    };
    if (marcaIdx >= 0) resultado.marca = marcas[marcaIdx] ?? "";
    if (typeof f[C_ETQ] === "number") resultado.etiquetas = decodificarTexto(poolTextos[f[C_ETQ]] ?? "", dicEtq, anchoEtq);
    if (flags & 1) resultado.destacado_home = true;
    else if (flags & 8) resultado.destacado_home = false;
    resultado.precio_antes = (f[C_PANTES] as number | null | undefined) ?? null;
    resultado.oferta = (f[C_OFERTA] as Oferta | null | undefined) ?? null;
    resultado.orden_home = (f[C_ORDENHOME] as number | null | undefined) ?? null;
    resultado.peso_valor = (f[C_PESOV] as number | string | null | undefined) ?? null;
    resultado.peso_unidad = f[C_PESOU] === undefined ? "" : texto(f, C_PESOU);
    if (soloConsulta) resultado.solo_consulta = soloConsulta;
    return resultado;
  });
}
