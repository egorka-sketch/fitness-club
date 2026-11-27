package handler

import "net/http"

type listResponse[T any] struct {
	Items []T `json:"items"`
	Total int `json:"total"`
}

func writeList[T any](w http.ResponseWriter, items []T) {
	if items == nil {
		items = []T{}
	}
	writeJson(w, http.StatusOK, listResponse[T]{Items: items, Total: len(items)})
}

func (h *Handler) ListClassTypes(w http.ResponseWriter, r *http.Request) {
	items, err := h.catalog.ListClassTypes(r.Context())
	if err != nil {
		handleError(w, err)
		return
	}
	writeList(w, items)
}

func (h *Handler) ListTrainers(w http.ResponseWriter, r *http.Request) {
	items, err := h.catalog.ListTrainers(r.Context())
	if err != nil {
		handleError(w, err)
		return
	}
	writeList(w, items)
}

func (h *Handler) ListTariffs(w http.ResponseWriter, r *http.Request) {
	items, err := h.catalog.ListActiveTariffs(r.Context())
	if err != nil {
		handleError(w, err)
		return
	}
	writeList(w, items)
}
