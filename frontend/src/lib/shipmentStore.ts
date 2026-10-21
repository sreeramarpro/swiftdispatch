import { shipments, type Shipment } from "../data/shipments"

let shipmentStore: Shipment[] = [...shipments]

export function getShipments() {
  return shipmentStore
}

export function getShipment(trackingNumber: string) {
  return shipmentStore.find(
    (shipment) =>
      shipment.trackingNumber.toUpperCase() === trackingNumber.toUpperCase(),
  )
}

export function addShipment(shipment: Shipment) {
  shipmentStore = [shipment, ...shipmentStore]
  return shipment
}
