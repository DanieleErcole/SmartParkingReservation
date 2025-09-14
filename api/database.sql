CREATE TABLE customer (
  email VARCHAR(255) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  surname VARCHAR(100) NOT NULL,
  psw TEXT NOT NULL
);

-- Possible extensions, insert an is_valid field to invalidate it when it expires or when the API blacklists it
CREATE TABLE refresh_token (
  token TEXT PRIMARY KEY,
  email VARCHAR(255) NOT NULL REFERENCES customer(email) ON DELETE CASCADE ON UPDATE CASCADE,
  device TEXT,
  ip_addr VARCHAR(45) -- both IPv4 and IPv6
);

CREATE TABLE parking (
  gateway_id SERIAL PRIMARY KEY,
  park_name VARCHAR(150) NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  open BOOLEAN NOT NULL DEFAULT TRUE,
  fee NUMERIC(5, 2) NOT NULL,
  open_time TIME NOT NULL,
  close_time TIME NOT NULL
);

CREATE TYPE lock_status AS ENUM ('free', 'reserved', 'waiting', 'occupied', 'out of order');

CREATE TABLE parking_slot (
  lock_id INT NOT NULL,
  gateway_id INT NOT NULL REFERENCES parking(gateway_id) ON DELETE CASCADE ON UPDATE CASCADE,
  status lock_status NOT NULL DEFAULT 'free',
  last_seen TIMESTAMP NOT NULL DEFAULT NOW(),

  PRIMARY KEY (lock_id, gateway_id)
);

CREATE TABLE reservation (
  id SERIAL PRIMARY KEY,
  start_date TIMESTAMP NOT NULL DEFAULT NOW(),
  end_date TIMESTAMP NOT NULL,
  email VARCHAR(255) NOT NULL REFERENCES customer(email) ON DELETE CASCADE ON UPDATE CASCADE,
  gateway_id INT NOT NULL,
  lock_id INT NOT NULL,
  plate_n VARCHAR(8) NOT NULL,

  UNIQUE(plate_n, start_date),
  CHECK (end_date > start_date),
  FOREIGN KEY (lock_id, gateway_id) REFERENCES parking_slot(lock_id, gateway_id) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE OR REPLACE FUNCTION check_plate_n_overlap() RETURNS trigger AS
$$
DECLARE
  last_end_date TIMESTAMP;
BEGIN
     SELECT r.end_date INTO last_end_date FROM reservation r
      WHERE r.plate_n = NEW.plate_n
      ORDER BY r.start_date DESC LIMIT 1;

    IF last_end_date IS NOT NULL AND NEW.start_date < last_end_date THEN
      RAISE EXCEPTION 'Overlapping';
      RETURN NULL;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION check_not_past_date() RETURNS trigger AS
$$
BEGIN
    IF NEW.start_date < NOW() THEN
        RAISE EXCEPTION 'PastDate';
        RETURN NULL;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- triggers
CREATE TRIGGER reservation_check_overlap
BEFORE INSERT ON reservation
FOR EACH ROW EXECUTE FUNCTION check_plate_n_overlap();

CREATE TRIGGER reservation_check_not_past_date
BEFORE INSERT ON reservation
FOR EACH ROW EXECUTE FUNCTION check_not_past_date();

INSERT INTO parking (park_name, latitude, longitude, open, fee, open_time, close_time)
VALUES ('Parcheggio Piazza della Vittoria', 44.402874, 8.945350, TRUE, 2.50, '07:00', '23:00');
INSERT INTO parking (park_name, latitude, longitude, open, fee, open_time, close_time)
VALUES ('Piccapietra', 44.4070624, 8.9339889, TRUE, 2.50, '07:00', '23:00');

INSERT INTO parking_slot (lock_id, gateway_id)
VALUES (1, 1);
INSERT INTO parking_slot (lock_id, gateway_id)
VALUES (2, 1);
INSERT INTO parking_slot (lock_id, gateway_id)
VALUES (1, 2);
INSERT INTO parking_slot (lock_id, gateway_id)
VALUES (2, 2);
