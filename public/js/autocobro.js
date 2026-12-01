/** Kiosco de autocobro: catálogo, carrito, pago y recibo. */
import { api } from './api.js';
import { el, boton, insignia, moneda, fecha, aviso } from './ui.js';

const estado = {
  usuario: null,
  productos: [],
  recomendados: [],
  etiquetas: [],
  carrito: new Map(),
  busqueda: '',
  metodo: 'efectivo',
  recibido: '',
  recibo: null,
};

const $ = (id) => document.getElementById(id);

async function iniciar() {
  try {
    const [sesion, etiquetas, productos] = await Promise.all([
      api.yo(),
      api.listarEtiquetas(),
      api.listarProductos(),
    ]);
    estado.usuario = sesion.usuario;
    estado.etiquetas = etiquetas.etiquetas;
    estado.productos = productos.productos;
    if (estado.usuario?.rol === 'cliente') {
      try {
        const recomendados = await api.recomendados();
        estado.recomendados = recomendados.productos || [];
      } catch {
        estado.recomendados = [];
      }
    }
  } catch (error) {
    aviso(error.message, true);
  }
  pintarSesion();
  pintarRecomendados();
  pintarProductos();
  pintarCarrito();
}

function pintarSesion() {
  const contenedor = $('sesion');
  contenedor.replaceChildren();
  if (!estado.usuario) {
    contenedor.append(el('span', { texto: 'Invitado' }));
    return;
  }
  contenedor.append(
    el('span', { texto: `Cobrando como ${estado.usuario.nombre}` }),
    boton('Salir', async () => {
      try {
        await api.logout();
        window.location.reload();
      } catch (error) {
        aviso(error.message, true);
      }
    }, { variante: 'secundario' }),
  );
}

function pintarRecomendados() {
  const contenedor = $('recomendados');
  contenedor.replaceChildren();
  if (estado.usuario?.rol !== 'cliente' || estado.recomendados.length === 0) {
    return;
  }

  const bloque = el('div', { clase: 'tarjeta recomendados' }, [
    el('h3', { clase: 'tarjeta__titulo', texto: 'Recomendados para ti' }),
    el('p', { clase: 'tarjeta__texto', texto: 'Basados en los gustos que registraste al crear tu cuenta.' }),
  ]);
  const fila = el('div', { clase: 'recomendaciones' });
  for (const producto of estado.recomendados) {
    fila.append(el('div', { clase: 'recomendacion' }, [
      el('strong', { texto: producto.nombre }),
      el('span', { clase: 'tarjeta__texto', texto: `${producto.categoria} · ${moneda(producto.precio)}` }),
      boton('Agregar', () => agregar(producto), { variante: 'secundario' }),
    ]));
  }
  bloque.append(fila);
  contenedor.append(bloque);
}

function pintarProductos() {
  const rejilla = $('productos');
  rejilla.replaceChildren();

  if (estado.productos.length === 0) {
    rejilla.append(el('p', { clase: 'vacio', texto: 'No hay productos que coincidan con la búsqueda.' }));
    return;
  }

  for (const producto of estado.productos) {
    const enCarrito = estado.carrito.get(producto.id_producto)?.cantidad || 0;
    const stock = Number(producto.cantidad_de_productos);
    const disponible = stock - enCarrito;
    const chips = producto.etiquetas
      ? el('div', { clase: 'fila etiquetas' }, producto.etiquetas.split(',').map((nombre) => insignia(nombre.trim())))
      : null;

    rejilla.append(el('article', { clase: 'tarjeta' }, [
      el('h3', { clase: 'tarjeta__titulo', texto: producto.nombre }),
      el('p', { clase: 'tarjeta__texto', texto: `${producto.categoria} · ${producto.clasificacion} · Catálogo ${producto.catalogo}` }),
      chips,
      el('div', { clase: 'tarjeta__pie' }, [
        el('span', { clase: 'tarjeta__precio', texto: moneda(producto.precio) }),
        el('div', { clase: 'fila' }, [
          insignia(stock === 0 ? 'Agotado' : `${disponible} disponibles`, stock === 0 ? 'peligro' : 'ok'),
          boton('Agregar', () => agregar(producto), { desactivado: disponible <= 0 }),
        ]),
      ]),
    ]));
  }
}

function agregar(producto) {
  const stock = Number(producto.cantidad_de_productos);
  const actual = estado.carrito.get(producto.id_producto)?.cantidad || 0;
  if (actual >= stock) {
    aviso(`No hay más existencias de ${producto.nombre}.`, true);
    return;
  }
  estado.carrito.set(producto.id_producto, { producto, cantidad: actual + 1 });
  estado.recibo = null;
  pintarProductos();
  pintarCarrito();
}

function cambiarCantidad(idProducto, delta) {
  const linea = estado.carrito.get(idProducto);
  if (!linea) return;
  const nueva = linea.cantidad + delta;
  const stock = Number(linea.producto.cantidad_de_productos);
  if (nueva <= 0) {
    estado.carrito.delete(idProducto);
  } else if (nueva > stock) {
    aviso(`Solo hay ${stock} unidades de ${linea.producto.nombre}.`, true);
    return;
  } else {
    estado.carrito.set(idProducto, { producto: linea.producto, cantidad: nueva });
  }
  pintarProductos();
  pintarCarrito();
}

function totalCarrito() {
  let total = 0;
  for (const { producto, cantidad } of estado.carrito.values()) {
    total += Number(producto.precio) * cantidad;
  }
  return Math.round(total * 100) / 100;
}

function pintarCarrito() {
  const carrito = $('carrito');
  const totalContenedor = $('total');
  const pago = $('pago');
  const recibo = $('recibo');
  carrito.replaceChildren();
  totalContenedor.replaceChildren();
  pago.replaceChildren();
  recibo.replaceChildren();

  if (estado.carrito.size === 0) {
    carrito.append(el('p', { clase: 'tarjeta__texto', texto: 'El carrito está vacío. Agrega un juego del catálogo.' }));
    pintarRecibo();
    return;
  }

  for (const [idProducto, linea] of estado.carrito) {
    carrito.append(el('div', { clase: 'carrito__linea' }, [
      el('span', { clase: 'carrito__nombre', texto: linea.producto.nombre }),
      el('span', { clase: 'carrito__precio', texto: moneda(Number(linea.producto.precio) * linea.cantidad) }),
      el('div', { clase: 'carrito__controles' }, [
        boton('−', () => cambiarCantidad(idProducto, -1), { variante: 'secundario' }),
        el('span', { texto: `${linea.cantidad}` }),
        boton('+', () => cambiarCantidad(idProducto, 1), { variante: 'secundario' }),
        boton('Quitar', () => {
          estado.carrito.delete(idProducto);
          pintarProductos();
          pintarCarrito();
        }, { variante: 'peligro' }),
      ]),
    ]));
  }

  const total = totalCarrito();
  totalContenedor.append(
    el('span', { texto: 'Total a pagar' }),
    el('strong', { texto: moneda(total) }),
  );
  pintarPago(total);
  pintarRecibo();
}

function pintarPago(total) {
  const contenedor = $('pago');
  const bloque = el('div', { clase: 'pago' });

  const selector = el('select', {
    id: 'metodo-pago',
    'aria-label': 'Método de pago',
    onchange: (evento) => {
      estado.metodo = evento.target.value;
      pintarCarrito();
    },
  }, [
    el('option', { value: 'efectivo', texto: 'Efectivo' }),
    el('option', { value: 'tarjeta', texto: 'Tarjeta' }),
  ]);
  selector.value = estado.metodo;
  bloque.append(el('div', { clase: 'campo' }, [
    el('label', { clase: 'campo__etiqueta', for: 'metodo-pago', texto: 'Método de pago' }),
    selector,
  ]));

  if (estado.metodo === 'efectivo') {
    const entrada = el('input', {
      id: 'recibido',
      type: 'number',
      min: '0',
      step: '0.01',
      inputmode: 'decimal',
      placeholder: `Monto recibido (${moneda(total)})`,
      value: estado.recibido,
      oninput: (evento) => {
        estado.recibido = evento.target.value;
        actualizarCambio(total);
      },
    });
    bloque.append(el('div', { clase: 'campo' }, [
      el('label', { clase: 'campo__etiqueta', for: 'recibido', texto: 'Monto recibido' }),
      entrada,
    ]));
    bloque.append(el('div', { clase: 'pago__cambio', id: 'cambio' }));
  }

  if (!estado.usuario) {
    bloque.append(el('p', { clase: 'tarjeta__texto', texto: 'Inicia sesión en la tienda para poder pagar con tu cuenta.' }));
  }

  bloque.append(boton(`Pagar ${moneda(total)}`, pagar, {
    variante: '',
    desactivado: !estado.usuario,
  }));

  contenedor.append(bloque);
  actualizarCambio(total);
}

function actualizarCambio(total) {
  const salida = $('cambio');
  if (!salida || estado.metodo !== 'efectivo') return;
  const recibido = Number(estado.recibido);
  salida.classList.remove('pago__cambio--falta');

  if (!estado.recibido || Number.isNaN(recibido)) {
    salida.textContent = 'Ingresa el monto recibido para calcular el cambio.';
    return;
  }
  if (recibido < total) {
    salida.classList.add('pago__cambio--falta');
    salida.textContent = `Falta ${moneda(total - recibido)}.`;
    return;
  }
  salida.textContent = `Cambio: ${moneda(recibido - total)}`;
}

async function pagar() {
  if (!estado.usuario) {
    aviso('Inicia sesión en la tienda para poder pagar.', true);
    return;
  }
  if (estado.carrito.size === 0) {
    aviso('El carrito está vacío.', true);
    return;
  }

  const total = totalCarrito();
  let cambio = 0;
  if (estado.metodo === 'efectivo') {
    const recibido = Number(estado.recibido);
    if (!recibido || Number.isNaN(recibido) || recibido < total) {
      aviso('El monto recibido no cubre el total.', true);
      return;
    }
    cambio = Math.round((recibido - total) * 100) / 100;
  }

  const items = [...estado.carrito.values()].map(({ producto, cantidad }) => ({
    id_producto: producto.id_producto,
    cantidad,
  }));

  try {
    const respuesta = await api.crearAutocobro({ items, metodo_pago: estado.metodo });
    estado.recibo = respuesta.recibo;
    estado.recibo.cambio = cambio;
    estado.carrito.clear();
    estado.recibido = '';
    estado.recomendados = [];
    try {
      const productos = await api.listarProductos(estado.busqueda);
      estado.productos = productos.productos;
      if (estado.usuario?.rol === 'cliente') {
        const recomendados = await api.recomendados();
        estado.recomendados = recomendados.productos || [];
      }
    } catch {
      // El pago ya se registró; si falla el refresco se conserva el catálogo anterior.
    }
    aviso(`Pago aceptado. Comprobante ${respuesta.recibo.numero_venta}.`);
  } catch (error) {
    aviso(error.message, true);
  }
  pintarRecomendados();
  pintarProductos();
  pintarCarrito();
}

function pintarRecibo() {
  const contenedor = $('recibo');
  contenedor.replaceChildren();
  const venta = estado.recibo;
  if (!venta) return;

  const bloque = el('div', { clase: 'recibo' }, [
    el('h3', { texto: 'Pago completado' }),
    el('p', { clase: 'tarjeta__texto', texto: `${venta.numero_venta} · ${fecha(venta.fecha)}` }),
    el('p', { clase: 'tarjeta__texto', texto: `Cliente: ${venta.cliente} · Pago: ${venta.metodo_de_pago}` }),
  ]);

  for (const detalle of venta.detalles) {
    bloque.append(el('div', { clase: 'recibo__linea' }, [
      el('span', { texto: `${detalle.nombre} x${detalle.cantidad}` }),
      el('span', { texto: moneda(Number(detalle.precio_unitario) * detalle.cantidad) }),
    ]));
  }

  bloque.append(el('div', { clase: 'recibo__linea recibo__linea--total' }, [
    el('span', { texto: 'Total' }),
    el('span', { texto: moneda(venta.total_venta) }),
  ]));

  if (Number(venta.cambio) > 0) {
    bloque.append(el('div', { clase: 'recibo__linea' }, [
      el('span', { texto: 'Cambio' }),
      el('span', { texto: moneda(venta.cambio) }),
    ]));
  }

  bloque.append(boton('Nueva compra', () => {
    estado.recibo = null;
    pintarCarrito();
  }, { variante: 'secundario' }));

  contenedor.append(bloque);
}

$('buscador').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  estado.busqueda = $('busqueda').value.trim();
  try {
    const productos = await api.listarProductos(estado.busqueda);
    estado.productos = productos.productos;
  } catch (error) {
    aviso(error.message, true);
  }
  pintarProductos();
});

iniciar();
