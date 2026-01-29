CREATE TABLE censos (
    id SERIAL PRIMARY KEY,
    numero_cuenta VARCHAR(20) NOT NULL,
    campus VARCHAR(10) NOT NULL CHECK (campus IN ('VS', 'CU', 'DANLI')),
    fecha_censo TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP,
    UNIQUE (numero_cuenta, campus)
);

CREATE TABLE solicitudes (
    id SERIAL PRIMARY KEY,
    censo_id INT NOT NULL,
    asignatura VARCHAR(100) NOT NULL,
    modalidad VARCHAR(20) NOT NULL CHECK (modalidad IN ('Presencial', 'Teledocencia')),
    horario VARCHAR(5) NOT NULL,
    FOREIGN KEY (censo_id) REFERENCES censos(id) ON DELETE CASCADE
);

CREATE TABLE admins (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    rol VARCHAR(20) NOT NULL CHECK (rol IN ('superadmin', 'admin')),
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE configuracion_censo (
    id SERIAL PRIMARY KEY,
    estado VARCHAR(10) NOT NULL CHECK (estado IN ('abierto', 'cerrado')),
    cierre_automatico TIMESTAMP,
    actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO configuracion_censo (estado)
VALUES ('abierto');

INSERT INTO admins (username, password_hash, rol)
VALUES ('kevin', '$2b$10$hK7Z5RjFZ5WQm1wI7R6r7OXKq7FZgY9g0Gk1yL8u5M9n9nM1BqK8e', 'superadmin');
