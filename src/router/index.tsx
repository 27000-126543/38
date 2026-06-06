import { createBrowserRouter, Navigate } from "react-router-dom";
import AppLayout from "../components/layout/AppLayout";
import ProtectedRoute from "./ProtectedRoute";
import Login from "../pages/Login/Login";
import Dashboard from "../pages/Dashboard/Dashboard";
import ProjectList from "../pages/Projects/ProjectList";
import ProjectDetail from "../pages/Projects/ProjectDetail";
import ProjectApply from "../pages/Projects/ProjectApply";
import ProjectBudget from "../pages/Projects/ProjectBudget";
import DesignPlan from "../pages/Projects/DesignPlan";
import ConflictDetection from "../pages/Projects/ConflictDetection";
import ConstructionPlan from "../pages/Projects/ConstructionPlan";
import DailyProgress from "../pages/Projects/DailyProgress";
import ProgressMonitor from "../pages/Projects/ProgressMonitor";
import ProcessAcceptance from "../pages/Projects/ProcessAcceptance";
import Rectification from "../pages/Projects/Rectification";
import MaterialChange from "../pages/Projects/MaterialChange";
import PaymentManagement from "../pages/Projects/PaymentManagement";
import Messages from "../pages/Messages/Messages";
import Approvals from "../pages/Approvals/Approvals";
import type { UserRole } from "../types";

const ALL_ROLES: UserRole[] = ["cultural", "design", "construction", "supervision", "finance"];

export const router = createBrowserRouter([
  {
    path: "/login",
    element: <Login />,
  },
  {
    path: "/",
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [
      {
        index: true,
        element: <Navigate to="/dashboard" replace />,
      },
      {
        path: "dashboard",
        element: (
          <ProtectedRoute allowedRoles={ALL_ROLES}>
            <Dashboard />
          </ProtectedRoute>
        ),
      },
      {
        path: "projects",
        children: [
          {
            index: true,
            element: (
              <ProtectedRoute allowedRoles={ALL_ROLES}>
                <ProjectList />
              </ProtectedRoute>
            ),
          },
          {
            path: ":id",
            element: (
              <ProtectedRoute allowedRoles={ALL_ROLES}>
                <ProjectDetail />
              </ProtectedRoute>
            ),
          },
          {
            path: ":id/apply",
            element: (
              <ProtectedRoute allowedRoles={["cultural"]}>
                <ProjectApply />
              </ProtectedRoute>
            ),
          },
          {
            path: ":id/budget",
            element: (
              <ProtectedRoute allowedRoles={["cultural", "finance"]}>
                <ProjectBudget />
              </ProtectedRoute>
            ),
          },
          {
            path: ":id/design",
            element: (
              <ProtectedRoute allowedRoles={["cultural", "design"]}>
                <DesignPlan />
              </ProtectedRoute>
            ),
          },
          {
            path: ":id/conflict",
            element: (
              <ProtectedRoute allowedRoles={["cultural", "design"]}>
                <ConflictDetection />
              </ProtectedRoute>
            ),
          },
          {
            path: ":id/plan",
            element: (
              <ProtectedRoute allowedRoles={["cultural", "construction", "supervision"]}>
                <ConstructionPlan />
              </ProtectedRoute>
            ),
          },
          {
            path: ":id/daily",
            element: (
              <ProtectedRoute allowedRoles={["construction", "supervision", "cultural"]}>
                <DailyProgress />
              </ProtectedRoute>
            ),
          },
          {
            path: ":id/progress",
            element: (
              <ProtectedRoute allowedRoles={["cultural", "construction", "supervision"]}>
                <ProgressMonitor />
              </ProtectedRoute>
            ),
          },
          {
            path: ":id/acceptance",
            element: (
              <ProtectedRoute allowedRoles={["supervision", "cultural"]}>
                <ProcessAcceptance />
              </ProtectedRoute>
            ),
          },
          {
            path: ":id/rectification",
            element: (
              <ProtectedRoute allowedRoles={["construction", "supervision", "cultural"]}>
                <Rectification />
              </ProtectedRoute>
            ),
          },
          {
            path: ":id/material",
            element: (
              <ProtectedRoute allowedRoles={["cultural", "construction", "finance"]}>
                <MaterialChange />
              </ProtectedRoute>
            ),
          },
          {
            path: ":id/payment",
            element: (
              <ProtectedRoute allowedRoles={["finance", "cultural"]}>
                <PaymentManagement />
              </ProtectedRoute>
            ),
          },
        ],
      },
      {
        path: "approvals",
        element: (
          <ProtectedRoute allowedRoles={["cultural", "design", "supervision", "finance"]}>
            <Approvals />
          </ProtectedRoute>
        ),
      },
      {
        path: "messages",
        element: (
          <ProtectedRoute allowedRoles={ALL_ROLES}>
            <Messages />
          </ProtectedRoute>
        ),
      },
      {
        path: "*",
        element: <Navigate to="/dashboard" replace />,
      },
    ],
  },
]);

export default router;
