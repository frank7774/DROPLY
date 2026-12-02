-- Droply · esquema PostgreSQL (extiende el modelo del informe, sección IX)
CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(150) NOT NULL,
  correo VARCHAR(150) UNIQUE NOT NULL,
  contrasena_hash VARCHAR(255) NOT NULL,
  telegram_id VARCHAR(50),
  plan VARCHAR(20) NOT NULL DEFAULT 'gratuito',
  rol VARCHAR(20) NOT NULL DEFAULT 'usuario',
  correo_verificado BOOLEAN NOT NULL DEFAULT FALSE,
  token_verificacion VARCHAR(80),
  token_recuperacion VARCHAR(80),
  codigo_telegram VARCHAR(20),
  consentimiento_en TIMESTAMP,
  creado_en TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS tiendas (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL UNIQUE,
  url_base TEXT NOT NULL,
  adaptador VARCHAR(30) NOT NULL DEFAULT 'vtex',
  activa BOOLEAN NOT NULL DEFAULT TRUE,
  frecuencia_minutos INT NOT NULL DEFAULT 60
);
CREATE TABLE IF NOT EXISTS categorias (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL UNIQUE,
  slug VARCHAR(100) NOT NULL UNIQUE,
  categoria_padre_id INT REFERENCES categorias(id)
);
CREATE TABLE IF NOT EXISTS productos (
  id SERIAL PRIMARY KEY,
  tienda_id INT NOT NULL REFERENCES tiendas(id),
  categoria_id INT NOT NULL REFERENCES categorias(id),
  nombre VARCHAR(300) NOT NULL,
  marca VARCHAR(100),
  clave_comparacion VARCHAR(200),
  url TEXT NOT NULL UNIQUE,
  imagen_url TEXT,
  sku_tienda VARCHAR(100)
);
CREATE INDEX IF NOT EXISTS idx_productos_clave ON productos(clave_comparacion);
CREATE TABLE IF NOT EXISTS precios_historial (
  id BIGSERIAL PRIMARY KEY,
  producto_id INT NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
  precio NUMERIC(12,2) NOT NULL CHECK (precio > 0),
  precio_lista NUMERIC(12,2),
  moneda CHAR(3) NOT NULL DEFAULT 'PEN',
  disponible BOOLEAN NOT NULL DEFAULT TRUE,
  verificado BOOLEAN NOT NULL DEFAULT FALSE,
  capturado_en TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_precios_producto_fecha ON precios_historial (producto_id, capturado_en DESC);
CREATE TABLE IF NOT EXISTS ofertas_detectadas (
  id SERIAL PRIMARY KEY,
  producto_id INT NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
  tipo VARCHAR(50) NOT NULL CHECK (tipo IN ('liquidacion_real','posible_error_precio','descuento_aparente')),
  precio_oferta NUMERIC(12,2) NOT NULL,
  precio_mediana_30d NUMERIC(12,2),
  porcentaje_descuento NUMERIC(5,2) NOT NULL,
  puntaje INT,
  estado VARCHAR(20) NOT NULL DEFAULT 'activa',
  detectada_en TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ofertas_estado ON ofertas_detectadas(estado, detectada_en DESC);
CREATE TABLE IF NOT EXISTS listas_seguimiento (
  id SERIAL PRIMARY KEY,
  usuario_id INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  producto_id INT NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
  precio_objetivo NUMERIC(12,2),
  activa BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (usuario_id, producto_id)
);
CREATE TABLE IF NOT EXISTS notificaciones (
  id SERIAL PRIMARY KEY,
  usuario_id INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  oferta_id INT REFERENCES ofertas_detectadas(id) ON DELETE SET NULL,
  producto_id INT REFERENCES productos(id) ON DELETE SET NULL,
  canal VARCHAR(20) NOT NULL,
  mensaje TEXT,
  enviada_en TIMESTAMP NOT NULL DEFAULT NOW(),
  leida BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS idx_notif_usuario ON notificaciones(usuario_id, enviada_en DESC);
CREATE TABLE IF NOT EXISTS reportes_oferta (
  id SERIAL PRIMARY KEY,
  oferta_id INT NOT NULL REFERENCES ofertas_detectadas(id) ON DELETE CASCADE,
  usuario_id INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  motivo VARCHAR(200),
  creado_en TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (oferta_id, usuario_id)
);
CREATE TABLE IF NOT EXISTS parametros_deteccion (
  clave VARCHAR(50) PRIMARY KEY,
  valor NUMERIC NOT NULL,
  descripcion TEXT
);
INSERT INTO parametros_deteccion (clave, valor, descripcion) VALUES
 ('umbral_liquidacion', 0.15, 'RN01: caída mínima frente a la mediana de 30 días'),
 ('umbral_error', 0.50, 'RN02: caída mínima frente a la mediana de 30 días'),
 ('umbral_error_otras', 0.40, 'RN02: diferencia mínima frente a otras tiendas'),
 ('umbral_inflado', 0.15, 'RN03: alza previa que se considera artificial'),
 ('umbral_verificacion', 0.60, 'Caída que exige segunda captura de verificación'),
 ('horas_por_confirmar', 24, 'RN08: horas sin verificar para marcar por confirmar'),
 ('reportes_para_ocultar', 3, 'RN09: reportes independientes para ocultar'),
 ('limite_seguimientos_gratuito', 20, 'RN05'),
 ('limite_alertas_dia_gratuito', 10, 'RN05'),
 ('limite_seguimientos_premium', 200, 'RN05'),
 ('limite_alertas_dia_premium', 100, 'RN05')
ON CONFLICT (clave) DO NOTHING;

-- Canales: teléfono / WhatsApp y Google
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS telefono VARCHAR(20);
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS telefono_verificado BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS codigo_telefono VARCHAR(10);
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS codigo_telefono_expira TIMESTAMP;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS whatsapp_activo BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS google_id VARCHAR(60);
CREATE UNIQUE INDEX IF NOT EXISTS idx_usuarios_telefono ON usuarios(telefono) WHERE telefono_verificado;
CREATE UNIQUE INDEX IF NOT EXISTS idx_usuarios_google ON usuarios(google_id) WHERE google_id IS NOT NULL;

-- Ajustes editables desde el panel (integraciones) y asistente de IA
CREATE TABLE IF NOT EXISTS configuracion (clave VARCHAR(60) PRIMARY KEY, valor TEXT NOT NULL, actualizado_en TIMESTAMP NOT NULL DEFAULT NOW());
ALTER TABLE ofertas_detectadas ADD COLUMN IF NOT EXISTS explicacion TEXT;
CREATE TABLE IF NOT EXISTS mensajes_asistente (
  id BIGSERIAL PRIMARY KEY, usuario_id INT REFERENCES usuarios(id) ON DELETE CASCADE, canal VARCHAR(20) NOT NULL DEFAULT 'web',
  rol VARCHAR(12) NOT NULL, texto TEXT NOT NULL, creado_en TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_msg_asistente ON mensajes_asistente (usuario_id, creado_en DESC);
