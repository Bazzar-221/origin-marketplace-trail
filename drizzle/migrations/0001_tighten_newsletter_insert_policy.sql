ALTER POLICY "Anyone can subscribe to the newsletter" ON public.newsletter_subscribers
WITH CHECK (
  char_length(email) BETWEEN 6 AND 254
  AND email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'
  AND source ~ '^[a-z0-9_-]{1,40}$'
);