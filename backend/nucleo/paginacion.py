from rest_framework.pagination import PageNumberPagination


class PaginacionSavia(PageNumberPagination):
    """`?page=` y `?page_size=` (máximo 100); respuesta `{count, next, previous, results}`."""

    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100
