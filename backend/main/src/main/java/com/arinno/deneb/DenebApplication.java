package com.arinno.deneb;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication(scanBasePackages = "com.arinno.deneb")
public class DenebApplication {
    public static void main(String[] args) {
        SpringApplication.run(DenebApplication.class, args);
    }
}
