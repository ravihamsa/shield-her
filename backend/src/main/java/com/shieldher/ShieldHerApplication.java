package com.shieldher;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

@SpringBootApplication
public class ShieldHerApplication {
    public static void main(String[] args) {
        loadEnvLocal();
        SpringApplication.run(ShieldHerApplication.class, args);
    }

    /**
     * Load KEY=VALUE pairs from a local .env.local file (project root when
     * started from backend/, or the working directory when started from the
     * root) into system properties, so placeholders such as
     * ${SUPABASE_DB_URL} and ${JWT_SECRET} resolve from it. Real environment
     * variables and explicit -D properties take precedence and are never
     * overwritten. Values are never printed.
     */
    private static void loadEnvLocal() {
        List<Path> candidates = List.of(Path.of(".env.local"), Path.of("..", ".env.local"));
        for (Path path : candidates) {
            if (!Files.isRegularFile(path)) continue;
            try {
                for (String line : Files.readAllLines(path)) {
                    String trimmed = line.trim();
                    if (trimmed.isEmpty() || trimmed.startsWith("#")) continue;
                    if (trimmed.startsWith("export ")) trimmed = trimmed.substring("export ".length()).trim();
                    int eq = trimmed.indexOf('=');
                    if (eq <= 0) continue;
                    String key = trimmed.substring(0, eq).trim();
                    String value = trimmed.substring(eq + 1).trim();
                    if (value.length() >= 2 && value.startsWith("\"") && value.endsWith("\"")) {
                        value = value.substring(1, value.length() - 1);
                    }
                    if (System.getenv(key) == null && System.getProperty(key) == null) {
                        System.setProperty(key, value);
                    }
                }
                System.out.println("Loaded local configuration from " + path.toAbsolutePath());
            } catch (IOException e) {
                System.err.println("Warning: could not read " + path + " (" + e.getMessage() + ")");
            }
            break; // first .env.local found wins
        }
    }
}
