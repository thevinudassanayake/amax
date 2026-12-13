-- 211: two risk rows were typed into the demo seed. They are retired wherever they still stand; the risk scan writes the real ones.
update insights.insight set superseded_at = now()
  where kind = 'risk' and superseded_at is null
    and body in ('Ayesha Rahman is planned at 120% in December', 'Nimal Silva has asked for leave Oct 27–30, the week before v2.5.0');
