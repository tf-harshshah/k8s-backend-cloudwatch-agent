import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { Module, Controller, Get, Logger } from "@nestjs/common";

@Controller()
class AppController {
  private readonly logger = new Logger(AppController.name);

  @Get("/health")
  health() {
    this.logger.log("Health check called");
    return { status: "ok" };
  }

  @Get("/error")
  simulateError() {
    this.logger.error("Simulated error hit", "AppController");
    return { status: "error logged" };
  }
}

@Module({ controllers: [AppController] })
class AppModule {}

async function bootstrap() {
  const logger = new Logger("Bootstrap");
  const app = await NestFactory.create(AppModule);

  await app.listen(3000);
  logger.log("Application started on port 3000");

  // emit a log every 10 s so CloudWatch always has something to show
  setInterval(() => {
    logger.log("Heartbeat — app is running");
  }, 10_000);
}

bootstrap();
