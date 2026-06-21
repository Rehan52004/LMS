import RouteLoader from '../../components/RouteLoader';

export const unstable_instant = true;

export default function Loading() {
  return <RouteLoader label="Loading transactions..." />;
}
