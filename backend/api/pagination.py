from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from collections import OrderedDict


class CustomPageNumberPagination(PageNumberPagination):
    """
    Custom pagination class that ensures HTTPS URLs in production
    """
    page_size = 100
    page_size_query_param = 'page_size'
    max_page_size = 1000

    def get_paginated_response(self, data):
        """
        Override to ensure pagination URLs are relative paths only
        This avoids protocol issues entirely
        """
        next_url = self.get_next_link()
        previous_url = self.get_previous_link()
        
        # Convert absolute URLs to relative paths
        if next_url:
            if next_url.startswith('http://') or next_url.startswith('https://'):
                from urllib.parse import urlparse
                parsed = urlparse(next_url)
                next_url = parsed.path + ('?' + parsed.query if parsed.query else '')
        
        if previous_url:
            if previous_url.startswith('http://') or previous_url.startswith('https://'):
                from urllib.parse import urlparse
                parsed = urlparse(previous_url)
                previous_url = parsed.path + ('?' + parsed.query if parsed.query else '')
        
        return Response(OrderedDict([
            ('count', self.page.paginator.count),
            ('next', next_url),
            ('previous', previous_url),
            ('results', data)
        ]))
