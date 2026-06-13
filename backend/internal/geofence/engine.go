package geofence

import (
	"fmt"
)

// ValidateCoordinates checks if the coordinates slice represents a valid closed polygon.
// Rule:
// - coordinates: Array of [latitude, longitude] pairs
// - First and last coordinates must be identical (closed polygon)
// - Minimum 4 points (3 unique + 1 closing point)
// - Latitude must be between -90 and 90
// - Longitude must be between -180 and 180
func ValidateCoordinates(coords [][]float64) error {
	if len(coords) < 4 {
		return fmt.Errorf("coordinates must contain at least 4 points (minimum 3 unique points plus a closing point)")
	}

	// Validate bounds of all coordinates
	for i, pt := range coords {
		if len(pt) != 2 {
			return fmt.Errorf("coordinate at index %d is invalid: must be a [latitude, longitude] pair", i)
		}
		lat, lng := pt[0], pt[1]
		if lat < -90 || lat > 90 {
			return fmt.Errorf("coordinate at index %d has invalid latitude %f: must be between -90 and 90", i, lat)
		}
		if lng < -180 || lng > 180 {
			return fmt.Errorf("coordinate at index %d has invalid longitude %f: must be between -180 and 180", i, lng)
		}
	}

	// Check if closed polygon
	first := coords[0]
	last := coords[len(coords)-1]
	if first[0] != last[0] || first[1] != last[1] {
		return fmt.Errorf("polygon is not closed: first point [%f, %f] and last point [%f, %f] must be identical", first[0], first[1], last[0], last[1])
	}

	return nil
}

// CoordinatesToWKT converts a slice of [latitude, longitude] coordinates to a PostGIS WKT Polygon string.
// Note: PostGIS WKT geometry coordinates are represented as Longitude (X) followed by Latitude (Y).
func CoordinatesToWKT(coords [][]float64) string {
	wkt := "POLYGON(("
	for i, c := range coords {
		if i > 0 {
			wkt += ", "
		}
		// c[0] = latitude, c[1] = longitude -> WKT expects "longitude latitude"
		wkt += fmt.Sprintf("%.8f %.8f", c[1], c[0])
	}
	wkt += "))"
	return wkt
}

// PointInPolygon determines if a point (lat, lng) is inside a polygon of [latitude, longitude] pairs.
// Using standard Ray-Casting algorithm.
func PointInPolygon(lat, lng float64, polygon [][]float64) bool {
	n := len(polygon)
	if n < 4 {
		return false
	}
	inside := false
	j := n - 1
	for i := 0; i < n; i++ {
		xi, yi := polygon[i][0], polygon[i][1] // xi = lat, yi = lng
		xj, yj := polygon[j][0], polygon[j][1] // xj = lat, yj = lng

		intersect := ((yi > lng) != (yj > lng)) &&
			(lat < (xj-xi)*(lng-yi)/(yj-yi)+xi)
		if intersect {
			inside = !inside
		}
		j = i
	}
	return inside
}
