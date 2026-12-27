// The pages about clients, projects and tasks that need the address or lead to another page.
import { clients, delivery } from "@vps/contracts";
import { useApiQuery } from "@vps/api-client/react";
import {
  ClientPage,
  ClientsPage,
  ProjectPage,
  ProjectsPage,
  ProjectTasks,
  TaskPage,
} from "@vps/feature-delivery";
import { getRouteApi, Navigate, useNavigate } from "@tanstack/react-router";
import { useBreadcrumb } from "./breadcrumb";

const clientRoute = getRouteApi("/shell/c/$publicId");
const projectRoute = getRouteApi("/shell/p/$publicId");
const tasksRoute = getRouteApi("/shell/p/$publicId/tasks");
const taskRoute = getRouteApi("/shell/t/$publicId");
const keyRoute = getRouteApi("/shell/k/$key");

const allClients = { label: "Clients", href: "/clients" };
const allProjects = { label: "Projects", href: "/projects" };

export function Clients() {
  const navigate = useNavigate();
  return (
    <ClientsPage
      onOpen={(publicId) => void navigate({ to: "/c/$publicId", params: { publicId } })}
    />
  );
}

export function Client() {
  const { publicId } = clientRoute.useParams();
  const { name } = useApiQuery(clients.client, { publicId });
  useBreadcrumb(allClients, { label: name });
  return <ClientPage key={publicId} publicId={publicId} />;
}

export function Projects() {
  const navigate = useNavigate();
  return (
    <ProjectsPage
      onOpen={(publicId) => void navigate({ to: "/p/$publicId", params: { publicId } })}
    />
  );
}

export function Project() {
  const { publicId } = projectRoute.useParams();
  const { name } = useApiQuery(delivery.project, { publicId });
  useBreadcrumb(allProjects, { label: name });
  return <ProjectPage key={publicId} publicId={publicId} />;
}

export function Tasks() {
  const { publicId } = tasksRoute.useParams();
  const { name } = useApiQuery(delivery.project, { publicId });
  useBreadcrumb(allProjects, { label: name });
  return <ProjectTasks key={publicId} publicId={publicId} />;
}

export function Task() {
  const { publicId } = taskRoute.useParams();
  const navigate = useNavigate();
  const { key, project } = useApiQuery(delivery.task, { publicId });
  useBreadcrumb(
    allProjects,
    { label: project.name, href: `/p/${project.publicId}/tasks` },
    { label: key },
  );
  return (
    <TaskPage
      key={publicId}
      publicId={publicId}
      onDeleted={(projectId) =>
        void navigate({ to: "/p/$publicId/tasks", params: { publicId: projectId } })
      }
    />
  );
}

/** `/k/ACME-12` leads to the task's own address, which never changes (ADR-011 §2). */
export function TaskByKey() {
  const { key } = keyRoute.useParams();
  const { publicId } = useApiQuery(delivery.taskByKey, { key });
  return <Navigate to="/t/$publicId" params={{ publicId }} replace />;
}
