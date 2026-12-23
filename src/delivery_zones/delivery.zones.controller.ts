import { Body, Controller, Get, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { DeliveryZonesService } from './delivery.zones.service.js';

@Controller('api/deliveryzones')
export class DeliveryZonesController {
  constructor(private readonly deliveryZonesService: DeliveryZonesService) {}

  @Get()
  @Throttle({ default: { limit: 300, ttl: 60_000 } })
  getDeliveryZones() {
    return this.deliveryZonesService.getDeliveryZones();
  }
  @Post('location')
  getDeliveryZoneByLocation(@Body() { location }: { location: string }) {
    return this.deliveryZonesService.getDeliveryZoneByLocation(location);
  }
}
