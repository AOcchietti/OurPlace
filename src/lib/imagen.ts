// Reduce la foto antes de guardarla: ocupa mucho menos y, al volver a generarla,
// se pierden los datos ocultos del original (como la ubicación).
export async function reducir(archivo: File, lado: number, calidad: number): Promise<Blob> {
  const url = URL.createObjectURL(archivo)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const escala = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight))
    const lienzo = document.createElement('canvas')
    lienzo.width = Math.round(img.naturalWidth * escala)
    lienzo.height = Math.round(img.naturalHeight * escala)
    lienzo.getContext('2d')!.drawImage(img, 0, 0, lienzo.width, lienzo.height)
    return await new Promise((bien, mal) =>
      lienzo.toBlob((b) => (b ? bien(b) : mal(new Error('sin imagen'))), 'image/jpeg', calidad),
    )
  } catch {
    throw new Error(`No se ha podido leer "${archivo.name}".`)
  } finally {
    URL.revokeObjectURL(url)
  }
}
