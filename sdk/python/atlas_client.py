"""
Zero-Dependency Python 3 Client for PROJECT ATLAS.

Uses only the Python standard library (`urllib.request`, `json`, `os`) so candidates
can write controllers in Python without installing extra packages.

When launched via `candidate/atlas.config.json` (`mode: "command"`), the simulator
sets `ATLAS_SIM_URL` automatically.
"""

from __future__ import annotations

import json
import os
import urllib.request
from typing import Any, Dict, List, Optional


class AtlasClient:
    def __init__(self, sim_url: Optional[str] = None, timeout: float = 10.0) -> None:
        self.sim_url = (sim_url or os.environ.get("ATLAS_SIM_URL") or "").rstrip("/")
        if not self.sim_url:
            raise RuntimeError(
                "ATLAS_SIM_URL is not set. Run this script via `npm run sim` / `npm run validate` "
                "(with candidate/atlas.config.json mode='command'), or pass sim_url explicitly."
            )
        self.timeout = timeout

    def call(self, tool: str, *args: Any) -> Dict[str, Any]:
        payload = json.dumps({"tool": tool, "args": list(args)}).encode("utf-8")
        req = urllib.request.Request(
            f"{self.sim_url}/tool",
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=self.timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))

    # --- Sensing & Inspection ---
    def get_robot_spec(self) -> Dict[str, Any]:
        return self.call("getRobotSpec")

    def get_robot_state(self) -> Dict[str, Any]:
        return self.call("getRobotState")

    def get_joint_positions(self) -> Dict[str, Any]:
        return self.call("getJointPositions")

    def get_end_effector_pose(self) -> Dict[str, Any]:
        return self.call("getEndEffectorPose")

    def scan_environment(self) -> Dict[str, Any]:
        return self.call("scanEnvironment")

    def get_object_pose(self, object_id: str) -> Dict[str, Any]:
        return self.call("getObjectPose", object_id)

    def inspect_gripper(self) -> Dict[str, Any]:
        return self.call("inspectGripper")

    def get_mission_status(self) -> Dict[str, Any]:
        return self.call("getMissionStatus")

    def get_execution_logs(self) -> Dict[str, Any]:
        return self.call("getExecutionLogs")

    # --- Kinematics & Collision ---
    def compute_fk(self, joints: List[float]) -> Dict[str, Any]:
        return self.call("computeFK", joints)

    def solve_ik(self, target_pose: Dict[str, Any], options: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        return self.call("solveIK", target_pose, options or {})

    def create_top_down_pose(self, position: List[float], yaw: float = 0.0) -> Dict[str, Any]:
        return self.call("createTopDownPose", position, yaw)

    def check_collision(self, configuration: Any, options: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        return self.call("checkCollision", configuration, options or {})

    # --- Actuation & Control ---
    def move_joints(self, joints: List[float], options: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        return self.call("moveJoints", joints, options or {})

    def move_to_pose(self, target_pose: Dict[str, Any], options: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        return self.call("moveToPose", target_pose, options or {})

    def close_gripper(self) -> Dict[str, Any]:
        return self.call("closeGripper")

    def open_gripper(self) -> Dict[str, Any]:
        return self.call("openGripper")

    def reset_simulation(self, options: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        return self.call("resetSimulation", options or {})

    def set_planned_path(self, waypoints: List[List[float]]) -> Dict[str, Any]:
        return self.call("setPlannedPath", waypoints)
