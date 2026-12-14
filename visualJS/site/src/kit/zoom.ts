// Масштаб холста. Летящие копии рисуются поверх страницы (в body) и должны быть того же размера, что и код.

let zoom = 1;

export const getZoom = (): number => zoom;

export const setZoom = (z: number): void => {
  zoom = z;
};
