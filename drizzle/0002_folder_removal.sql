CREATE TRIGGER IF NOT EXISTS clear_removed_folder
BEFORE DELETE ON folders
BEGIN
  UPDATE items SET folder = NULL WHERE folder = OLD.id AND owner = OLD.owner;
END;
