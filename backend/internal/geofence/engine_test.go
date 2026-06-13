package geofence

import (
	"testing"
)

func TestValidateCoordinates(t *testing.T) {
	tests := []struct {
		name    string
		coords  [][]float64
		wantErr bool
	}{
		{
			name: "Valid closed polygon",
			coords: [][]float64{
				{37.7749, -122.4194},
				{37.7849, -122.4194},
				{37.7849, -122.4094},
				{37.7749, -122.4094},
				{37.7749, -122.4194},
			},
			wantErr: false,
		},
		{
			name: "Too few points",
			coords: [][]float64{
				{37.7749, -122.4194},
				{37.7849, -122.4194},
				{37.7749, -122.4194},
			},
			wantErr: true,
		},
		{
			name: "Not closed polygon",
			coords: [][]float64{
				{37.7749, -122.4194},
				{37.7849, -122.4194},
				{37.7849, -122.4094},
				{37.7749, -122.4094},
			},
			wantErr: true,
		},
		{
			name: "Out of bounds latitude",
			coords: [][]float64{
				{95.0, -122.4194},
				{37.7849, -122.4194},
				{37.7849, -122.4094},
				{95.0, -122.4194},
			},
			wantErr: true,
		},
		{
			name: "Out of bounds longitude",
			coords: [][]float64{
				{37.7749, -185.0},
				{37.7849, -122.4194},
				{37.7849, -122.4094},
				{37.7749, -185.0},
			},
			wantErr: true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := ValidateCoordinates(tt.coords)
			if (err != nil) != tt.wantErr {
				t.Errorf("ValidateCoordinates() error = %v, wantErr %v", err, tt.wantErr)
			}
		})
	}
}

func TestPointInPolygon(t *testing.T) {
	// Simple square polygon: [37.7, -122.5] to [37.8, -122.4]
	poly := [][]float64{
		{37.7, -122.5},
		{37.8, -122.5},
		{37.8, -122.4},
		{37.7, -122.4},
		{37.7, -122.5},
	}

	tests := []struct {
		name   string
		lat    float64
		lng    float64
		inside bool
	}{
		{
			name:   "Point clearly inside",
			lat:    37.75,
			lng:    -122.45,
			inside: true,
		},
		{
			name:   "Point clearly outside (North-East)",
			lat:    37.9,
			lng:    -122.3,
			inside: false,
		},
		{
			name:   "Point clearly outside (South-West)",
			lat:    37.6,
			lng:    -122.6,
			inside: false,
		},
		{
			name:   "Point on border (West)",
			lat:    37.75,
			lng:    -122.5,
			inside: false, // Edge cases can vary, standard raycast considers boundary outside
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := PointInPolygon(tt.lat, tt.lng, poly)
			if got != tt.inside {
				t.Errorf("PointInPolygon() = %v, want %v", got, tt.inside)
			}
		})
	}
}
