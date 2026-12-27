/**
 * ============================================================================
 * Invitación de boda · Carlos & Dianik · 11 de marzo de 2027 · Bayamo, Cuba
 * Lógica en JavaScript puro (Vanilla JS), sin librerías externas.
 * ----------------------------------------------------------------------------
 * Módulos:
 *   1. Configuración general (datos editables del evento)
 *   2. Encabezado fijo con fondo al hacer scroll
 *   3. Cuenta regresiva
 *   4. Animaciones de aparición al desplazar (IntersectionObserver)
 *   5. Reproductor de música flotante (con manejo de autoplay)
 *   6. Formulario de confirmación de asistencia (RSVP) por WhatsApp
 * ============================================================================
 */

'use strict';

/* ============================================================================
   1. CONFIGURACIÓN GENERAL — edita aquí los datos del evento
   ============================================================================ */
const CONFIGURACION = {
  /**
   * Fecha y hora del evento en formato ISO 8601.
   * "T17:00:00-05:00" = 17:00 horas en Cuba (UTC-5), inicio de la ceremonia.
   * Para cambiar la fecha, modifica solo este texto.
   */
  fechaEvento: '2027-03-11T17:00:00-05:00',

  /**
   * Número de WhatsApp que recibirá las confirmaciones.
   * Formato internacional: código de país + número, SIN "+", SIN espacios y SIN guiones.
   * Ejemplo para Cuba: 53 (país) + 5XXXXXXX (móvil) → "5351234567".
   * ⚠️ SUSTITUYE este número de ejemplo por el número real de los novios.
   */
  telefonoWhatsapp: '+5356410296',

  /** Nombres que aparecen dentro del mensaje de WhatsApp. */
  nombresNovios: 'Carlos y Dianik'
};

/* ============================================================================
   2. ENCABEZADO FIJO: añade un fondo sólido cuando el invitado baja por la página
   ============================================================================ */
function iniciarEncabezado() {
  const encabezado = document.getElementById('encabezado');
  if (!encabezado) return;

  let actualizacionPendiente = false;

  // Aplica o quita la clase según la posición vertical del scroll
  function actualizarFondo() {
    encabezado.classList.toggle('encabezado--visible', window.scrollY > 40);
    actualizacionPendiente = false;
  }

  // Escucha el scroll de forma pasiva y agrupa las actualizaciones con requestAnimationFrame
  window.addEventListener('scroll', () => {
    if (actualizacionPendiente) return;
    actualizacionPendiente = true;
    window.requestAnimationFrame(actualizarFondo);
  }, { passive: true });

  actualizarFondo();
}

/* ============================================================================
   3. CUENTA REGRESIVA: calcula días, horas, minutos y segundos hasta el evento
   ============================================================================ */
function iniciarCuentaRegresiva() {
  // Referencias a los cuatro números que se actualizan cada segundo
  const elementos = {
    dias: document.querySelector('[data-unidad="dias"]'),
    horas: document.querySelector('[data-unidad="horas"]'),
    minutos: document.querySelector('[data-unidad="minutos"]'),
    segundos: document.querySelector('[data-unidad="segundos"]')
  };
  const mensaje = document.getElementById('mensaje-cuenta');
  if (!elementos.dias) return;

  const fechaObjetivo = new Date(CONFIGURACION.fechaEvento).getTime();
  let intervalo = null;

  // Añade un cero a la izquierda cuando el número tiene un solo dígito
  function formatear(valor) {
    return String(valor).padStart(2, '0');
  }

  // Detiene el temporizador cuando el evento ya comenzó
  function detener() {
    if (intervalo) {
      clearInterval(intervalo);
      intervalo = null;
    }
  }

  function actualizar() {
    const restante = fechaObjetivo - Date.now();

    // Si la fecha ya pasó, mostramos ceros y un mensaje especial
    if (restante <= 0) {
      Object.values(elementos).forEach((elemento) => {
        elemento.textContent = '00';
      });
      if (mensaje) mensaje.textContent = '¡Llegó el gran día! Gracias por acompañarnos.';
      detener();
      return;
    }

    const segundosTotales = Math.floor(restante / 1000);
    const dias = Math.floor(segundosTotales / 86400);
    const horas = Math.floor((segundosTotales % 86400) / 3600);
    const minutos = Math.floor((segundosTotales % 3600) / 60);
    const segundos = segundosTotales % 60;

    elementos.dias.textContent = formatear(dias);
    elementos.horas.textContent = formatear(horas);
    elementos.minutos.textContent = formatear(minutos);
    elementos.segundos.textContent = formatear(segundos);
  }

  actualizar();                          // Primer cálculo inmediato, sin esperar 1 segundo
  intervalo = setInterval(actualizar, 1000);
}

/* ============================================================================
   4. ANIMACIONES DE APARICIÓN AL DESPLAZAR
   Añade la clase .visible a los elementos .revelar cuando entran en pantalla.
   ============================================================================ */
function iniciarAnimacionesDesplazamiento() {
  const elementos = document.querySelectorAll('.revelar');
  if (!elementos.length) return;

  const movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Sin IntersectionObserver o con movimiento reducido: todo se muestra al instante
  if (!('IntersectionObserver' in window) || movimientoReducido) {
    elementos.forEach((elemento) => elemento.classList.add('visible'));
    return;
  }

  const observador = new IntersectionObserver((entradas, obs) => {
    entradas.forEach((entrada) => {
      if (!entrada.isIntersecting) return;
      entrada.target.classList.add('visible');
      obs.unobserve(entrada.target); // Solo se anima una vez
    });
  }, {
    threshold: 0.12,               // Se activa cuando se ve el 12 % del elemento
    rootMargin: '0px 0px -6% 0px'  // Se adelanta ligeramente antes del borde inferior
  });

  elementos.forEach((elemento) => observador.observe(elemento));
}

/* ============================================================================
   5. REPRODUCTOR DE MÚSICA FLOTANTE
   ----------------------------------------------------------------------------
   Los navegadores móviles (y muchos de escritorio) bloquean la reproducción
   automática de audio sin interacción del usuario. Estrategia:
     a) Intentamos reproducir al cargar; si el navegador lo permite, suena.
     b) Si lo bloquea, reintentamos con la primera interacción del invitado
        (toque, clic, tecla o rueda del ratón).
     c) El botón flotante siempre permite reproducir o pausar manualmente.
   ============================================================================ */
function iniciarReproductorMusica() {
  const boton = document.getElementById('boton-musica');
  const audio = document.getElementById('audio-fondo');
  if (!boton || !audio) return;

  const etiqueta = boton.querySelector('.reproductor__etiqueta');
  const estadoAccesible = document.getElementById('estado-musica');

  let musicaActiva = false;        // true mientras el audio está sonando
  let pausadaPorUsuario = false;   // el invitado pausó la música de forma intencional
  let errorAudio = false;          // el archivo no existe o no se pudo reproducir

  // Sincroniza el aspecto del botón con el estado real del audio
  function reflejarEstado() {
    boton.dataset.estado = musicaActiva ? 'reproduciendo' : 'pausada';
    boton.setAttribute('aria-pressed', String(musicaActiva));
    if (etiqueta) {
      etiqueta.textContent = errorAudio ? 'Sin audio' : (musicaActiva ? 'Pausar' : 'Música');
    }
  }

  // Marca el error una sola vez y lo anuncia a lectores de pantalla
  function marcarErrorAudio(mensaje) {
    if (!errorAudio) {
      errorAudio = true;
      if (estadoAccesible) estadoAccesible.textContent = mensaje;
    }
    musicaActiva = false;
    reflejarEstado();
  }

  // Intenta reproducir el audio y gestiona la promesa que devuelven los navegadores modernos
  function reproducir() {
    const intento = audio.play();

    // Navegadores muy antiguos: play() no devuelve promesa
    if (!intento || typeof intento.then !== 'function') {
      musicaActiva = true;
      reflejarEstado();
      return;
    }

    intento.then(() => {
      musicaActiva = true;
      errorAudio = false;
      reflejarEstado();
    }).catch((error) => {
      // "NotAllowedError" = autoplay bloqueado: es lo esperado, se reintenta con la primera interacción
      if (error && error.name === 'NotAllowedError') {
        musicaActiva = false;
        reflejarEstado();
        return;
      }
      // Cualquier otro fallo suele significar que falta el archivo placeholder.mp3
      marcarErrorAudio('No se pudo reproducir la música. Comprueba que el archivo de audio exista.');
    });
  }

  function pausar() {
    audio.pause();
    musicaActiva = false;
    reflejarEstado();
  }

  // --- Primera interacción del usuario (solución a la restricción de autoplay) ---
  const eventosInteraccion = ['pointerdown', 'touchstart', 'keydown', 'wheel'];

  function quitarEscuchaPrimeraInteraccion() {
    eventosInteraccion.forEach((nombreEvento) => {
      window.removeEventListener(nombreEvento, alPrimeraInteraccion);
    });
  }

  function alPrimeraInteraccion(evento) {
    // Si el toque fue sobre el propio botón de música, lo gestiona su evento "click"
    if (evento.target instanceof Element && evento.target.closest('#boton-musica')) return;

    quitarEscuchaPrimeraInteraccion();
    if (!pausadaPorUsuario && !musicaActiva) reproducir();
  }

  eventosInteraccion.forEach((nombreEvento) => {
    window.addEventListener(nombreEvento, alPrimeraInteraccion, { passive: true });
  });

  // --- Clic en el botón flotante: alterna entre reproducir y pausar ---
  boton.addEventListener('click', () => {
    quitarEscuchaPrimeraInteraccion();
    if (musicaActiva) {
      pausadaPorUsuario = true;
      pausar();
    } else {
      pausadaPorUsuario = false;
      reproducir();
    }
  });

  // --- Errores de carga del archivo de audio (por ejemplo, si falta placeholder.mp3) ---
  audio.addEventListener('error', () => {
    marcarErrorAudio('El archivo de música no está disponible.');
  });

  reflejarEstado();
  reproducir(); // Primer intento: puede sonar o quedar bloqueado hasta la primera interacción
}

/* ============================================================================
   6. FORMULARIO DE CONFIRMACIÓN (RSVP) POR WHATSAPP
   ----------------------------------------------------------------------------
   Al pulsar "Confirmar por WhatsApp" se valida el nombre, se arma un mensaje
   con el nombre del invitado y el número de personas, y se abre wa.me con
   ese mensaje listo para enviar. No hace falta servidor ni base de datos.
   ============================================================================ */
function iniciarFormularioRsvp() {
  const formulario = document.getElementById('formulario-rsvp');
  if (!formulario) return;

  const campoNombre = document.getElementById('nombre');
  const campoPersonas = document.getElementById('personas');
  const campoMensaje = document.getElementById('mensaje');
  const grupoPersonas = document.getElementById('campo-personas');
  const radiosAsistencia = formulario.querySelectorAll('input[name="asistencia"]');
  const botonesPaso = formulario.querySelectorAll('[data-accion]');
  const errorNombre = document.getElementById('error-nombre');
  const estado = document.getElementById('estado-formulario');

  const MIN_PERSONAS = 1;
  const MAX_PERSONAS = 10;

  /* --- Selector de número de personas (− / +) --- */
  function ajustarPersonas(incremento) {
    const actual = parseInt(campoPersonas.value, 10) || MIN_PERSONAS;
    const nuevo = Math.min(MAX_PERSONAS, Math.max(MIN_PERSONAS, actual + incremento));
    campoPersonas.value = String(nuevo);
  }

  botonesPaso.forEach((boton) => {
    boton.addEventListener('click', () => {
      ajustarPersonas(boton.dataset.accion === 'sumar' ? 1 : -1);
    });
  });

  // Si el invitado escribe un valor fuera de rango, lo corregimos al salir del campo
  campoPersonas.addEventListener('blur', () => {
    const valor = parseInt(campoPersonas.value, 10);
    const corregido = Number.isNaN(valor) ? MIN_PERSONAS : Math.min(MAX_PERSONAS, Math.max(MIN_PERSONAS, valor));
    campoPersonas.value = String(corregido);
  });

  /* --- Mostrar u ocultar el número de personas según la respuesta --- */
  function actualizarAsistencia() {
    const seleccionada = formulario.querySelector('input[name="asistencia"]:checked');
    const asistira = !seleccionada || seleccionada.value === 'si';
    grupoPersonas.hidden = !asistira;
    campoPersonas.disabled = !asistira;
  }

  radiosAsistencia.forEach((radio) => radio.addEventListener('change', actualizarAsistencia));

  /* --- Validación del nombre --- */
  function validarNombre() {
    const valido = campoNombre.value.trim().length >= 2;
    campoNombre.setAttribute('aria-invalid', String(!valido));
    campoNombre.closest('.campo').classList.toggle('campo--error', !valido);
    if (errorNombre) errorNombre.hidden = valido;
    return valido;
  }

  // Si ya se mostró un error, lo reevaluamos mientras el invitado escribe
  campoNombre.addEventListener('input', () => {
    if (campoNombre.getAttribute('aria-invalid') === 'true') validarNombre();
  });

  /* --- Redacción del mensaje de WhatsApp --- */
  function construirMensaje(datos) {
    const lineas = ['¡Hola, ' + CONFIGURACION.nombresNovios + '! Soy ' + datos.nombre + '.'];

    if (datos.asistencia === 'si') {
      lineas.push('Confirmo con alegría mi asistencia a su boda del 11 de marzo de 2027.');
      lineas.push('Número de personas: ' + datos.personas + '.');
    } else {
      lineas.push('Lamentablemente no podré asistir a su boda, pero les deseo toda la felicidad del mundo.');
    }

    if (datos.mensaje) {
      lineas.push('Mensaje: ' + datos.mensaje);
    }

    return lineas.join('\n');
  }

  /* --- Envío del formulario --- */
  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault(); // Evita recargar la página

    // 1) Validación del nombre
    if (!validarNombre()) {
      campoNombre.focus();
      if (estado) {
        estado.textContent = 'Escribe tu nombre para continuar.';
        estado.classList.add('formulario__estado--error');
      }
      return;
    }

    // 2) Recogemos los datos ya limpios
    const seleccionada = formulario.querySelector('input[name="asistencia"]:checked');
    const personasEscritas = parseInt(campoPersonas.value, 10);
    const datos = {
      nombre: campoNombre.value.trim().replace(/\s+/g, ' '),
      asistencia: seleccionada ? seleccionada.value : 'si',
      personas: Number.isNaN(personasEscritas)
        ? MIN_PERSONAS
        : Math.min(MAX_PERSONAS, Math.max(MIN_PERSONAS, personasEscritas)),
      mensaje: campoMensaje.value.trim()
    };

    // 3) Construimos la URL de la API de WhatsApp (wa.me) con el mensaje codificado
    const mensaje = construirMensaje(datos);
    const urlWhatsapp = 'https://wa.me/' + CONFIGURACION.telefonoWhatsapp + '?text=' + encodeURIComponent(mensaje);

    /* ------------------------------------------------------------------------
       ¿CÓMO CAMBIARLO POR UN SCRIPT PHP? (opcional, si tu hosting tiene PHP)
       ------------------------------------------------------------------------
       En lugar de abrir WhatsApp, puedes enviar los datos a un archivo propio:

       1) Sustituye las líneas de "window.open(...)" por esta petición:

          fetch('enviar.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(datos)
          })
            .then(function (respuesta) { return respuesta.json(); })
            .then(function () {
              estado.textContent = '¡Gracias! Tu confirmación fue enviada.';
            })
            .catch(function () {
              estado.textContent = 'No se pudo enviar. Inténtalo de nuevo.';
            });

       2) Crea el archivo "enviar.php" junto a index.html:

          <?php
          header('Content-Type: application/json; charset=utf-8');
          $datos = json_decode(file_get_contents('php://input'), true);
          $nombre = strip_tags($datos['nombre'] ?? '');
          $asistencia = ($datos['asistencia'] ?? '') === 'si' ? 'Sí' : 'No';
          $personas = (int) ($datos['personas'] ?? 1);
          $mensaje = strip_tags($datos['mensaje'] ?? '');
          $cuerpo = "Nombre: $nombre\nAsistencia: $asistencia\nPersonas: $personas\nMensaje: $mensaje";
          mail('tucorreo@ejemplo.com', 'Confirmación de boda', $cuerpo);
          echo json_encode(array('ok' => true));

       3) Recuerda cambiar 'tucorreo@ejemplo.com' por tu correo real.
       ------------------------------------------------------------------------ */

    if (estado) {
      estado.classList.remove('formulario__estado--error');
      estado.textContent = 'Abriendo WhatsApp con tu mensaje...';
    }

    // 4) Abrimos WhatsApp en una pestaña nueva.
    //    Si el navegador bloquea la ventana emergente, navegamos en la misma pestaña.
    const ventana = window.open(urlWhatsapp, '_blank');
    if (ventana) {
      ventana.opener = null; // Buena práctica de seguridad
    } else {
      window.location.href = urlWhatsapp;
    }
  });

  // Estado inicial: coherencia entre la opción marcada y el campo de personas
  actualizarAsistencia();
}

/* ============================================================================
   INICIO: cuando el HTML está listo se activan todos los módulos
   ============================================================================ */
document.addEventListener('DOMContentLoaded', () => {
  iniciarEncabezado();
  iniciarCuentaRegresiva();
  iniciarAnimacionesDesplazamiento();
  iniciarReproductorMusica();
  iniciarFormularioRsvp();
});
